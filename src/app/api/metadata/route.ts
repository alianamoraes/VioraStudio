import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { fetchSourceMeta, parseSource } from "@/lib/sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  url: z.string().min(3).max(500),
});

export async function POST(request: Request) {
  if (!rateLimit(`meta:${clientIp(request)}`, 12, 60_000)) {
    return Response.json(
      { error: "Muitas buscas em sequência. Espere um minutinho e tente de novo." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Cole um link válido." }, { status: 400 });
  }

  const source = parseSource(parsed.data.url);
  if (!source) {
    return Response.json(
      { error: "Link não reconhecido. Aceitamos YouTube (watch, youtu.be, Shorts), posts com vídeo do X/Twitter e reels/posts do Instagram." },
      { status: 400 }
    );
  }

  try {
    const meta = await fetchSourceMeta(source);
    return Response.json({ meta });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Falha ao buscar o conteúdo." },
      { status: 422 }
    );
  }
}