import { promises as fs } from "node:fs";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { jobs, type Job } from "@/db/schema";
import { activeJobs, cleanupVault, serializeJob } from "@/lib/downloader";
import { isActiveStatus } from "@/lib/formats";
import { getOwnerToken } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

async function findOwnedJob(id: string): Promise<Job | null> {
  if (!z.string().uuid().safeParse(id).success) return null;
  const owner = await getOwnerToken();
  if (!owner) return null;
  const [job] = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, id), eq(jobs.ownerToken, owner)))
    .limit(1);
  return job ?? null;
}

export async function GET(_request: Request, context: Context) {
  const { id } = await context.params;
  const job = await findOwnedJob(id);
  if (!job) {
    return Response.json({ error: "Conversão não encontrada." }, { status: 404 });
  }

  if (
    isActiveStatus(job.status) &&
    !activeJobs.has(job.id) &&
    Date.now() - job.updatedAt.getTime() > 90_000
  ) {
    await cleanupVault().catch(() => {});
    const refreshed = await findOwnedJob(id);
    return Response.json({ job: serializeJob(refreshed ?? job) });
  }

  return Response.json({ job: serializeJob(job) });
}

export async function DELETE(_request: Request, context: Context) {
  const { id } = await context.params;
  const job = await findOwnedJob(id);
  if (!job) {
    return Response.json({ error: "Conversão não encontrada." }, { status: 404 });
  }
  if (activeJobs.has(job.id)) {
    return Response.json(
      { error: "Esta conversão ainda está em andamento." },
      { status: 409 }
    );
  }
  if (job.filePath) await fs.unlink(job.filePath).catch(() => {});
  await db.delete(jobs).where(eq(jobs.id, job.id));
  return Response.json({ ok: true });
}