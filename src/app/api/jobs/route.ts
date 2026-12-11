import { after, NextResponse } from "next/server";
import { z } from "zod";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { jobs } from "@/db/schema";
import {
  activeJobs,
  cleanupVault,
  MAX_CONCURRENT,
  processJob,
  serializeJob,
  VAULT_TTL_HOURS,
} from "@/lib/downloader";
import { sanitizeFilename } from "@/lib/formats";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { getOwnerToken, newOwnerToken, OWNER_COOKIE, ownerCookieOptions } from "@/lib/session";
import { parseSource, thumbnailFor } from "@/lib/sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  url: z.string().min(3).max(500),
  mode: z.enum(["video", "audio", "sticker"]),
  fit: z.enum(["blur", "crop"]).optional(),
  trimStart: z.number().int().min(0).max(60).optional(),
  format: z.enum(["mp4", "webm", "mkv", "mp3", "m4a", "opus", "wav", "flac", "webp", "gif"]),
  quality: z
    .enum(["best", "2160", "1440", "1080", "720", "480", "360", "320", "256", "192", "128"])
    .optional(),
  filename: z.string().max(160).optional(),
  meta: z
    .object({
      title: z.string().max(300).optional(),
      author: z.string().max(200).nullable().optional(),
      duration: z.number().int().positive().max(60 * 60 * 24).nullable().optional(),
      thumbnail: z.string().max(1500).nullable().optional(),
    })
    .optional(),
});

const VIDEO_FORMAT_IDS = new Set(["mp4", "webm", "mkv"]);
const AUDIO_FORMAT_IDS = new Set(["mp3", "m4a", "opus", "wav", "flac"]);
const STICKER_FORMAT_IDS = new Set(["webp", "gif"]);

export async function POST(request: Request) {
  if (!rateLimit(`job:${clientIp(request)}`, 8, 60_000)) {
    return Response.json(
      { error: "Muitas conversões em sequência. Espere um minutinho e tente de novo." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Parâmetros inválidos para a conversão." }, { status: 400 });
  }
  const data = parsed.data;

  const allowedFormats =
    data.mode === "video"
      ? VIDEO_FORMAT_IDS
      : data.mode === "audio"
        ? AUDIO_FORMAT_IDS
        : STICKER_FORMAT_IDS;
  if (!allowedFormats.has(data.format)) {
    return Response.json(
      { error: "Formato incompatível com o modo escolhido." },
      { status: 400 }
    );
  }

  const source = parseSource(data.url);
  if (!source) {
    return Response.json({ error: "Link inválido para YouTube, X ou Instagram." }, { status: 400 });
  }

  if (activeJobs.size >= MAX_CONCURRENT) {
    return Response.json(
      { error: "Muitas conversões ao mesmo tempo. Aguarde algumas terminar e tente de novo." },
      { status: 429 }
    );
  }

  void cleanupVault().catch(() => {});

  const existingOwner = await getOwnerToken();
  const owner = existingOwner ?? newOwnerToken();

  const title = data.meta?.title?.trim() || "Conteúdo para download";
  const filename = sanitizeFilename(data.filename ?? title);
  const rawThumb = data.meta?.thumbnail ?? null;
  const thumbnail =
    rawThumb && /^https:\/\//i.test(rawThumb)
      ? rawThumb
      : source.platform === "youtube"
        ? thumbnailFor(source.id)
        : null;
  const expiresAt = new Date(Date.now() + VAULT_TTL_HOURS * 3600_000);

  const [job] = await db
    .insert(jobs)
    .values({
      url: source.canonicalUrl,
      platform: source.platform,
      videoId: source.id,
      ownerToken: owner,
      title,
      author: data.meta?.author ?? null,
      thumbnail,
      duration: data.meta?.duration ?? null,
      mode: data.mode,
      format: data.format,
      quality: data.mode === "sticker" ? "best" : (data.quality ?? "best"),
      fit: data.mode === "sticker" ? (data.fit ?? "blur") : null,
      trimStart: data.mode === "sticker" ? (data.trimStart ?? 0) : null,
      filename,
      status: "queued",
      progress: 0,
      stage: "Na fila de processamento…",
      expiresAt,
    })
    .returning();

  after(() => {
    void processJob(job.id).catch(() => {});
  });

  const response = NextResponse.json({ job: serializeJob(job) }, { status: 201 });
  if (!existingOwner) {
    response.cookies.set(OWNER_COOKIE, owner, ownerCookieOptions);
  }
  return response;
}

export async function GET(request: Request) {
  const owner = await getOwnerToken();
  if (!owner) return Response.json({ jobs: [], total: 0 });

  const { searchParams } = new URL(request.url);
  const limit = Math.min(Math.max(parseInt(searchParams.get("limit") ?? "10", 10) || 10, 1), 50);

  await cleanupVault().catch(() => {});
  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(jobs)
      .where(eq(jobs.ownerToken, owner))
      .orderBy(desc(jobs.createdAt))
      .limit(limit),
    db.select({ value: count() }).from(jobs).where(eq(jobs.ownerToken, owner)),
  ]);
  return Response.json({ jobs: rows.map(serializeJob), total: totalRows[0]?.value ?? 0 });
}
