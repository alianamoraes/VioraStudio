import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { and, eq, inArray, lt, ne } from "drizzle-orm";
import { db } from "@/db";
import { jobs, type Job } from "@/db/schema";
import {
  isLossless,
  platformLabel,
  type Platform,
  type SerializedJob,
} from "@/lib/formats";
import { ensureTools, ffmpegDir, spawnEnv, ytCookiesArgs, ytDlpPath } from "@/lib/tools";
import { cobaltFallback } from "@/lib/cobalt";

export const VAULT_DIR = path.join(os.tmpdir(), "viora-vault");
export const VAULT_TTL_HOURS = 6;
export const MAX_CONCURRENT = 4;
const JOB_TIMEOUT_MS = 15 * 60_000;

const globalActive = globalThis as typeof globalThis & {
  __vioraActiveJobs?: Set<string>;
};
export const activeJobs = globalActive.__vioraActiveJobs ?? new Set<string>();
globalActive.__vioraActiveJobs = activeJobs;

async function updateJob(id: string, values: Partial<typeof jobs.$inferInsert>) {
  await db
    .update(jobs)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(jobs.id, id));
}

function videoSelector(quality: string, format: string): string {
  const height = quality === "best" ? null : parseInt(quality, 10);
  const cap = height ? `[height<=${height}]` : "";
  if (format === "webm") {
    return `bv*[ext=webm]${cap}+ba[ext=webm]/bv*${cap}+ba/b${cap}/bv*+ba/b`;
  }
  if (format === "mkv") {
    return `bv*${cap}+ba/b${cap}/bv*+ba/b`;
  }
  return `bv*[ext=mp4]${cap}+ba[ext=m4a]/bv*${cap}+ba/b${cap}/bv*+ba/b`;
}

function buildArgs(job: Job): string[] {
  const outputTpl =
    job.mode === "sticker"
      ? path.join(VAULT_DIR, `${job.id}.source.%(ext)s`)
      : path.join(VAULT_DIR, `${job.id}.%(ext)s`);

  const args = [
    "--js-runtimes", "node",
    "--no-playlist",
    "--no-mtime",
    "--newline",
    "--socket-timeout", "20",
    "--retries", "3",
    "--concurrent-fragments", "4",
    "--max-filesize", "2G",
    "--ffmpeg-location", ffmpegDir(),
    ...ytCookiesArgs(),
    "-o", outputTpl,
  ];

  if (job.mode === "audio") {
    args.push("-f", "ba/b", "-x", "--audio-format", job.format);
    if (!isLossless(job.format)) {
      const kbps = job.quality === "best" ? "0" : job.quality;
      args.push("--audio-quality", kbps === "0" ? "0" : `${kbps}K`);
    }
  } else if (job.mode === "sticker") {
    args.push("-f", "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b");
  } else {
    args.push(
      "-f", videoSelector(job.quality, job.format),
      "--merge-output-format", job.format
    );
  }

  args.push(job.url);
  return args;
}

async function findSourceFile(id: string): Promise<string | null> {
  const entries = await fs.readdir(VAULT_DIR).catch(() => [] as string[]);
  let best: { file: string; size: number } | null = null;
  for (const name of entries) {
    if (!name.startsWith(`${id}.source.`) || name.endsWith(".part") || name.endsWith(".ytdl")) continue;
    const full = path.join(VAULT_DIR, name);
    const stat = await fs.stat(full).catch(() => null);
    if (!stat || !stat.isFile() || stat.size === 0) continue;
    if (!best || stat.size > best.size) best = { file: full, size: stat.size };
  }
  return best?.file ?? null;
}

function runFfmpeg(args: string[], timeoutMs = 5 * 60_000): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(path.join(ffmpegDir(), "ffmpeg"), args, { env: spawnEnv() });
    let finished = false;
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
    }, timeoutMs);
    child.on("error", () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve(false);
    });
    child.on("close", (code) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve(code === 0);
    });
  });
}

function stickerScale(mode: string): string {
  if (mode === "crop") {
    return "scale=512:512:force_original_aspect_ratio=increase,crop=512:512";
  }
  return [
    "split[bg][fg]",
    "[bg]scale=512:512:force_original_aspect_ratio=increase,crop=512:512,gblur=sigma=20[bg2]",
    "[fg]scale=512:512:force_original_aspect_ratio=decrease[fg2]",
    "[bg2][fg2]overlay=(W-w)/2:(H-h)/2",
  ].join(";");
}

async function convertSticker(job: Job, sourcePath: string): Promise<RunResult> {
  const outputPath = path.join(VAULT_DIR, `${job.id}.${job.format}`);
  const start = Math.max(0, Math.min(job.trimStart ?? 0, 60));
  const seek = start > 0 ? ["-ss", String(start)] : [];
  const scale = stickerScale(job.fit ?? "blur");

  if (job.format === "gif") {
    const args = [
      "-y", ...seek, "-t", "10", "-i", sourcePath,
      "-vf", `fps=10,${scale},split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
      "-loop", "0",
      outputPath,
    ];
    const ok = await runFfmpeg(args);
    return ok
      ? { ok: true }
      : { ok: false, error: "Falha ao converter para GIF. Tente outro link." };
  }

  const attempts = [
    { t: "10", fps: "12", q: "45" },
    { t: "8", fps: "10", q: "35" },
    { t: "6", fps: "10", q: "25" },
  ];

  for (let i = 0; i < attempts.length; i++) {
    const a = attempts[i];
    const args = [
      "-y", ...seek, "-t", a.t, "-i", sourcePath,
      "-vf", `fps=${a.fps},${scale},format=yuva420p`,
      "-loop", "0",
      "-c:v", "libwebp_anim",
      "-lossless", "0",
      "-compression_level", "4",
      "-q:v", a.q,
      "-preset", "picture",
      "-an",
      outputPath,
    ];
    const ok = await runFfmpeg(args);
    if (!ok) continue;
    const stat = await fs.stat(outputPath).catch(() => null);
    if (!stat) continue;
    if (stat.size <= 512 * 1024 || i === attempts.length - 1) return { ok: true };
  }

  const stat = await fs.stat(outputPath).catch(() => null);
  if (stat && stat.size > 0) return { ok: true };
  return { ok: false, error: "Não foi possível criar a figurinha. Tente um vídeo mais curto." };
}

function friendlyError(raw: string): string {
  const text = raw.toLowerCase();
  if (text.includes("sign in to confirm") || text.includes("not a bot")) {
    return "O YouTube está exigindo verificação anti-robô deste servidor agora (restrição temporária de IP). Tente de novo em alguns minutos — links do X e Instagram não são afetados.";
  }
  if (
    text.includes("login required") ||
    text.includes("requires authentication") ||
    text.includes("log in") ||
    text.includes("login_requested") ||
    text.includes("checkpoint_required")
  ) {
    return "Este conteúdo exige login (perfil privado ou restrito). Só dá para baixar conteúdo público.";
  }
  if (text.includes("protected") || text.includes("private")) {
    return "Este perfil/conteúdo é privado ou protegido — não é acessível publicamente.";
  }
  if (
    text.includes("no video could be found") ||
    text.includes("there is no video") ||
    text.includes("doesn't contain a video") ||
    text.includes("no media found")
  ) {
    return "Este post não contém vídeo. Envie um link de post com vídeo.";
  }
  if (text.includes("rate-limit") || text.includes("too many requests") || text.includes("429")) {
    return "A plataforma limitou as requisições temporariamente. Espere um pouco e tente de novo.";
  }
  if (text.includes("video unavailable") || text.includes("has been removed") || text.includes("not available")) {
    return "Conteúdo indisponível: pode ter sido removido ou estar bloqueado na sua região.";
  }
  if (text.includes("age")) {
    return "Este vídeo tem restrição de idade e a plataforma exige login para acessá-lo.";
  }
  if (text.includes("members-only") || text.includes("join this channel")) {
    return "Vídeo exclusivo para membros do canal — não é acessível publicamente.";
  }
  if (text.includes("live event") || text.includes("live stream")) {
    return "Transmissões ao vivo ainda não são suportadas — espere a live terminar e tente de novo.";
  }
  if (text.includes("max-filesize") || text.includes("file is larger")) {
    return "O arquivo passou do limite de 2 GB do cofre. Escolha uma qualidade menor.";
  }
  if (text.includes("timed out") || text.includes("timeout")) {
    return "O processamento demorou demais e foi cancelado. Tente uma qualidade menor.";
  }
  return "Não foi possível processar este conteúdo. Tente novamente ou escolha outro formato/qualidade.";
}

type RunResult = { ok: boolean; error?: string };

function runYtDlp(job: Job): Promise<RunResult> {
  return new Promise((resolve) => {
    const child = spawn(ytDlpPath(), buildArgs(job), { env: spawnEnv() });
    const label = platformLabel((job.platform as Platform) ?? "youtube");

    let stderrTail = "";
    let stdoutBuffer = "";
    let secondPhase = false;
    let lastPct = 0;
    let lastProgress = 0;
    let lastWrite = 0;
    let converting = false;
    let finished = false;

    const timer = setTimeout(() => {
      stderrTail += "\nProcess timed out.";
      child.kill("SIGKILL");
    }, JOB_TIMEOUT_MS);

    const writeProgress = (progress: number, status?: string, stage?: string) => {
      const now = Date.now();
      const rounded = Math.min(99, Math.round(progress));
      if (rounded <= lastProgress && !status) return;
      if (now - lastWrite < 700 && !status) return;
      lastProgress = Math.max(lastProgress, rounded);
      lastWrite = now;
      void updateJob(job.id, {
        progress: lastProgress,
        ...(status ? { status } : {}),
        ...(stage ? { stage } : {}),
      }).catch(() => {});
    };

    const handleLine = (line: string) => {
      const pctMatch = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
      if (pctMatch) {
        const pct = parseFloat(pctMatch[1]);
        if (pct < lastPct - 5) secondPhase = true;
        lastPct = pct;
        const mapped = secondPhase ? 55 + pct * 0.35 : pct * 0.55;
        writeProgress(
          Math.max(mapped, 3),
          "downloading",
          secondPhase
            ? job.mode === "video"
              ? "Baixando a faixa de áudio…"
              : `Baixando do ${label}…`
            : `Baixando do ${label}…`
        );
        return;
      }
      if (/\[(Merger|ExtractAudio|VideoConvertor|VideoRemuxer|Fixup)/i.test(line)) {
        if (!converting) {
          converting = true;
          writeProgress(92, "converting", `Convertendo para ${job.format.toUpperCase()} com ffmpeg…`);
        }
        return;
      }
      if (/\[(youtube|twitter|instagram)\]/i.test(line) && lastProgress < 3) {
        writeProgress(3, "downloading", `Extraindo os streams do ${label}…`);
      }
    };

    child.stdout.on("data", (chunk: Buffer) => {
      stdoutBuffer += chunk.toString();
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() ?? "";
      for (const line of lines) handleLine(line);
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderrTail = (stderrTail + chunk.toString()).slice(-4000);
    });

    child.on("error", (err) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve({ ok: false, error: `Ferramenta indisponível: ${err.message}` });
    });

    child.on("close", (code) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (code === 0) resolve({ ok: true });
      else resolve({ ok: false, error: friendlyError(stderrTail) });
    });
  });
}

async function findOutputFile(id: string): Promise<{ file: string; size: number } | null> {
  const entries = await fs.readdir(VAULT_DIR).catch(() => [] as string[]);
  let best: { file: string; size: number } | null = null;
  for (const name of entries) {
    if (!name.startsWith(`${id}.`) || name.includes(".source.") || name.endsWith(".part") || name.endsWith(".ytdl")) continue;
    const full = path.join(VAULT_DIR, name);
    const stat = await fs.stat(full).catch(() => null);
    if (!stat || !stat.isFile() || stat.size === 0) continue;
    if (!best || stat.size > best.size) best = { file: full, size: stat.size };
  }
  return best;
}

export async function processJob(jobId: string): Promise<void> {
  if (activeJobs.has(jobId)) return;
  activeJobs.add(jobId);
  try {
    await fs.mkdir(VAULT_DIR, { recursive: true, mode: 0o700 });
    const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
    if (!job) return;

    await updateJob(jobId, {
      status: "downloading",
      progress: 2,
      stage: `Contatando ${platformLabel((job.platform as Platform) ?? "youtube")}…`,
    });

    const ready = await ensureTools();
    if (!ready) {
      await updateJob(jobId, {
        status: "failed",
        error: "As ferramentas de conversão estão sendo preparadas no servidor. Tente novamente em 1 minuto.",
        stage: null,
      });
      return;
    }

    let result = await runYtDlp(job);

    if (!result.ok && job.platform === "youtube" && job.mode !== "sticker") {
      const fb = await cobaltFallback(job, VAULT_DIR, (progress, stage) => {
        void updateJob(jobId, { status: "downloading", progress, stage }).catch(() => {});
      }).catch(() => ({ ok: false }));
      if (fb.ok) result = { ok: true };
    }

    if (!result.ok) {
      await updateJob(jobId, {
        status: "failed",
        error: result.error ?? "Falha desconhecida.",
        stage: null,
      });
      return;
    }

    if (job.mode === "sticker") {
      const sourcePath = await findSourceFile(jobId);
      if (!sourcePath) {
        await updateJob(jobId, {
          status: "failed",
          error: "Não foi possível preparar o vídeo para a figurinha. Tente outro link.",
          stage: null,
        });
        return;
      }
      await updateJob(jobId, {
        status: "converting",
        progress: 92,
        stage: job.format === "webp"
          ? "Criando figurinha para o WhatsApp…"
          : "Convertendo para GIF animado…",
      });
      const converted = await convertSticker(job, sourcePath);
      await fs.unlink(sourcePath).catch(() => {});
      if (!converted.ok) {
        await updateJob(jobId, { status: "failed", error: converted.error ?? "Falha na conversão.", stage: null });
        return;
      }
    }

    const output = await findOutputFile(jobId);
    if (!output) {
      await updateJob(jobId, {
        status: "failed",
        error: "O arquivo final não foi encontrado no cofre. Tente novamente.",
        stage: null,
      });
      return;
    }

    await fs.chmod(output.file, 0o600).catch(() => {});

    await updateJob(jobId, {
      status: "ready",
      progress: 100,
      stage: "Salvo no cofre — pronto para baixar",
      filePath: output.file,
      fileSize: output.size,
      error: null,
    });
  } catch {
    await updateJob(jobId, {
      status: "failed",
      error: "Erro inesperado no servidor.",
      stage: null,
    }).catch(() => {});
  } finally {
    activeJobs.delete(jobId);
  }
}

export async function cleanupVault(): Promise<void> {
  const expired = await db
    .select()
    .from(jobs)
    .where(and(lt(jobs.expiresAt, new Date()), ne(jobs.status, "expired")));
  for (const job of expired) {
    if (job.filePath) await fs.unlink(job.filePath).catch(() => {});
    await updateJob(job.id, {
      status: "expired",
      filePath: null,
      stage: "Arquivo removido do cofre",
    });
  }

  const stale = await db
    .select()
    .from(jobs)
    .where(inArray(jobs.status, ["queued", "downloading", "converting"]));
  for (const job of stale) {
    const idleMs = Date.now() - job.updatedAt.getTime();
    if (!activeJobs.has(job.id) && idleMs > 90_000) {
      await updateJob(job.id, {
        status: "failed",
        error: "O processamento foi interrompido. Envie o link novamente.",
        stage: null,
      });
    }
  }
}

export function serializeJob(job: Job): SerializedJob {
  return {
    id: job.id,
    platform: (job.platform as Platform) ?? "youtube",
    videoId: job.videoId,
    url: job.url,
    title: job.title,
    author: job.author,
    thumbnail: job.thumbnail,
    duration: job.duration,
    mode: job.mode as SerializedJob["mode"],
    format: job.format,
    quality: job.quality,
    filename: job.filename,
    status: job.status as SerializedJob["status"],
    progress: job.progress,
    stage: job.stage,
    fileSize: job.fileSize,
    error: job.error,
    createdAt: job.createdAt.toISOString(),
    expiresAt: job.expiresAt.toISOString(),
  };
}