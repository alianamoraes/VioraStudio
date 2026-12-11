import { createReadStream, promises as fs } from "node:fs";
import { Readable } from "node:stream";
import path from "node:path";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { jobs } from "@/db/schema";
import { VAULT_DIR } from "@/lib/downloader";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { getOwnerToken } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mkv: "video/x-matroska",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  opus: "audio/ogg",
  wav: "audio/wav",
  flac: "audio/flac",
  webp: "image/webp",
  gif: "image/gif",
};

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  if (!rateLimit(`dl:${clientIp(request)}`, 30, 60_000)) {
    return Response.json({ error: "Muitas requisições. Tente de novo em instantes." }, { status: 429 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return Response.json({ error: "Link inválido." }, { status: 400 });
  }

  const owner = await getOwnerToken();
  if (!owner) {
    return Response.json({ error: "Arquivo indisponível neste navegador." }, { status: 404 });
  }

  const [job] = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, id), eq(jobs.ownerToken, owner)))
    .limit(1);

  if (!job || job.status !== "ready" || !job.filePath) {
    return Response.json(
      { error: "Arquivo indisponível — ele pode ter expirado ou a conversão falhou." },
      { status: 404 }
    );
  }

  const vaultRoot = path.resolve(VAULT_DIR) + path.sep;
  const resolvedFile = path.resolve(job.filePath);
  if (!resolvedFile.startsWith(vaultRoot)) {
    return Response.json({ error: "Arquivo inválido." }, { status: 403 });
  }

  const stat = await fs.stat(resolvedFile).catch(() => null);
  if (!stat || !stat.isFile()) {
    return Response.json({ error: "Arquivo removido do cofre." }, { status: 404 });
  }

  const ext = path.extname(resolvedFile).slice(1).toLowerCase() || job.format;
  const downloadName = `${job.filename}.${ext}`;
  const encoded = encodeURIComponent(downloadName);

  const stream = Readable.toWeb(createReadStream(resolvedFile)) as ReadableStream;

  return new Response(stream, {
    headers: {
      "Content-Type": MIME[ext] ?? "application/octet-stream",
      "Content-Length": String(stat.size),
      "Content-Disposition": `attachment; filename="${encoded}"; filename*=UTF-8''${encoded}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
