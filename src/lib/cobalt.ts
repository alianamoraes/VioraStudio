import { spawn } from "node:child_process";
import { createWriteStream, promises as fs } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { Job } from "@/db/schema";
import { isLossless } from "@/lib/formats";
import { ffmpegDir, spawnEnv } from "@/lib/tools";

const DEFAULT_POOL = [
  "https://cobalt-backend.canine.tools",
  "https://cobaltapi.kittycat.boo",
  "https://cobaltapi.squair.xyz",
];

const MAX_BYTES = 2 * 1024 * 1024 * 1024;

function instances(): string[] {
  const own = process.env.COBALT_API_URL?.trim();
  if (own) return [own.replace(/\/+$/, "")];
  const pool = process.env.COBALT_INSTANCES?.split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  return pool?.length ? pool.slice(0, 4) : DEFAULT_POOL;
}

function cobaltBody(job: Job): Record<string, unknown> {
  if (job.mode === "audio") {
    const formatMap: Record<string, string> = {
      mp3: "mp3",
      m4a: "best",
      opus: "opus",
      wav: "wav",
      flac: "wav",
    };
    const bitrate = job.quality === "best" ? "320" : job.quality === "192" ? "128" : job.quality;
    return {
      url: job.url,
      downloadMode: "audio",
      audioFormat: formatMap[job.format] ?? "mp3",
      audioBitrate: ["320", "256", "128", "96", "64", "8"].includes(bitrate) ? bitrate : "128",
      filenameStyle: "basic",
      localProcessing: "disabled",
      alwaysProxy: true,
    };
  }
  return {
    url: job.url,
    downloadMode: "auto",
    videoQuality: job.quality === "best" ? "max" : job.quality,
    youtubeVideoCodec: job.format === "mp4" ? "h264" : "vp9",
    youtubeVideoContainer: job.format,
    filenameStyle: "basic",
    localProcessing: "disabled",
    alwaysProxy: true,
  };
}

type CobaltResponse = {
  status: string;
  url?: string;
  filename?: string;
  picker?: Array<{ type: string; url: string }>;
  error?: { code?: string };
};

async function requestCobalt(api: string, job: Job): Promise<CobaltResponse | null> {
  try {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
    };
    const key = process.env.COBALT_API_KEY?.trim();
    if (key) headers.Authorization = `Api-Key ${key}`;
    const res = await fetch(`${api}/`, {
      method: "POST",
      headers,
      body: JSON.stringify(cobaltBody(job)),
      signal: AbortSignal.timeout(25_000),
    });
    const data = (await res.json()) as CobaltResponse;
    if (data.status === "error") return null;
    return data;
  } catch {
    return null;
  }
}

function extFromFilename(filename: string | undefined, fallback: string): string {
  if (!filename) return fallback;
  const ext = path.extname(filename).slice(1).toLowerCase();
  return /^[a-z0-9]{1,5}$/.test(ext) ? ext : fallback;
}

function isSafeTunnelUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      const [a, b] = host.split(".").map(Number);
      if (a === 0 || a === 10 || a === 127) return false;
      if (a === 172 && b >= 16 && b <= 31) return false;
      if (a === 192 && b === 168) return false;
      if (a === 169 && b === 254) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function downloadTunnel(
  url: string,
  dest: string,
  onProgress: (fraction: number) => void
): Promise<boolean> {
  if (!isSafeTunnelUrl(url)) return false;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10 * 60_000) });
    if (!res.ok || !res.body || (res.url && !isSafeTunnelUrl(res.url))) return false;
    const total = Number(res.headers.get("content-length") ?? 0);
    let received = 0;
    const source = Readable.fromWeb(res.body as import("node:stream/web").ReadableStream);
    source.on("data", (chunk: Buffer) => {
      received += chunk.length;
      if (received > MAX_BYTES) {
        source.destroy(new Error("too large"));
        return;
      }
      if (total > 0) onProgress(received / total);
    });
    await pipeline(source, createWriteStream(dest));
    const stat = await fs.stat(dest).catch(() => null);
    return !!stat && stat.size > 0;
  } catch {
    await fs.unlink(dest).catch(() => {});
    return false;
  }
}

function transcodeAudio(input: string, output: string, format: string, quality: string): Promise<boolean> {
  return new Promise((resolve) => {
    const args = ["-y", "-i", input];
    if (format === "mp3") {
      args.push("-c:a", "libmp3lame", "-b:a", `${quality === "best" ? 320 : parseInt(quality, 10) || 192}k`);
    } else if (format === "flac") {
      args.push("-c:a", "flac");
    } else if (format === "opus") {
      args.push("-c:a", "libopus", "-b:a", `${quality === "best" ? 160 : parseInt(quality, 10) || 128}k`);
    } else if (format === "m4a") {
      args.push("-c:a", "aac", "-b:a", `${quality === "best" ? 256 : parseInt(quality, 10) || 192}k`);
    } else {
      args.push("-c:a", "pcm_s16le");
    }
    args.push(output);
    const child = spawn(path.join(ffmpegDir(), "ffmpeg"), args, { env: spawnEnv(), stdio: "ignore" });
    const timer = setTimeout(() => child.kill("SIGKILL"), 5 * 60_000);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve(code === 0);
    });
    child.on("error", () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

export type CobaltResult = { ok: boolean };

export async function cobaltFallback(
  job: Job,
  vaultDir: string,
  onProgress: (progress: number, stage: string) => void
): Promise<CobaltResult> {
  for (const api of instances()) {
    const data = await requestCobalt(api, job);
    if (!data) continue;

    let tunnelUrl: string | undefined;
    let filename: string | undefined;
    if ((data.status === "tunnel" || data.status === "redirect") && data.url) {
      tunnelUrl = data.url;
      filename = data.filename;
    } else if (data.status === "picker" && data.picker?.length) {
      const first = data.picker.find((p) => p.type === "video") ?? data.picker[0];
      tunnelUrl = first.url;
    }
    if (!tunnelUrl) continue;

    onProgress(12, "Rota alternativa: baixando via servidor parceiro…");

    const wantedExt = job.format;
    const gotExt = extFromFilename(filename, wantedExt);
    const needsTranscode = job.mode === "audio" && gotExt !== wantedExt;
    const downloadPath = path.join(vaultDir, `${job.id}.src.${gotExt}`);
    const finalPath = path.join(vaultDir, `${job.id}.${wantedExt}`);

    const ok = await downloadTunnel(tunnelUrl, downloadPath, (fraction) => {
      onProgress(12 + Math.round(fraction * 75), "Rota alternativa: baixando via servidor parceiro…");
    });
    if (!ok) continue;

    if (needsTranscode) {
      onProgress(92, `Convertendo para ${wantedExt.toUpperCase()} com ffmpeg…`);
      const converted = await transcodeAudio(downloadPath, finalPath, wantedExt, job.quality);
      await fs.unlink(downloadPath).catch(() => {});
      if (!converted) {
        await fs.unlink(finalPath).catch(() => {});
        continue;
      }
    } else {
      const target = path.join(vaultDir, `${job.id}.${gotExt}`);
      await fs.rename(downloadPath, target).catch(() => {});
      if (isLossless(wantedExt) && gotExt !== wantedExt) {
        await fs.unlink(target).catch(() => {});
        continue;
      }
    }

    onProgress(98, "Salvando no cofre…");
    return { ok: true };
  }
  return { ok: false };
}