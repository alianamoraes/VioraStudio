import { spawn } from "node:child_process";
import type { Platform } from "@/lib/formats";
import { ensureTools, spawnEnv, ytCookiesArgs, ytDlpPath } from "@/lib/tools";

export type ParsedSource = {
  platform: Platform;
  id: string;
  canonicalUrl: string;
};

export type SourceMeta = {
  platform: Platform;
  id: string;
  title: string;
  author: string | null;
  thumbnail: string | null;
  duration: number | null;
  maxHeight: number | null;
  degraded?: boolean;
};

const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

export function thumbnailFor(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function parseSource(input: string): ParsedSource | null {
  const trimmed = input.trim();
  if (YT_ID_RE.test(trimmed)) {
    return {
      platform: "youtube",
      id: trimmed,
      canonicalUrl: `https://www.youtube.com/watch?v=${trimmed}`,
    };
  }

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");

  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    if (YT_ID_RE.test(id)) {
      return { platform: "youtube", id, canonicalUrl: `https://www.youtube.com/watch?v=${id}` };
    }
    return null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com" || host.endsWith(".youtube.com")) {
    const v = url.searchParams.get("v");
    if (v && YT_ID_RE.test(v)) {
      return { platform: "youtube", id: v, canonicalUrl: `https://www.youtube.com/watch?v=${v}` };
    }
    const match = url.pathname.match(/^\/(?:shorts|live|embed|v)\/([a-zA-Z0-9_-]{11})/);
    if (match) {
      return {
        platform: "youtube",
        id: match[1],
        canonicalUrl: `https://www.youtube.com/watch?v=${match[1]}`,
      };
    }
    return null;
  }

  if (host === "twitter.com" || host === "x.com") {
    const match = url.pathname.match(/^\/(?:i\/(?:web\/)?status|[A-Za-z0-9_]{1,20}\/status)\/(\d{5,25})/);
    if (match) {
      return {
        platform: "twitter",
        id: match[1],
        canonicalUrl: `https://twitter.com/i/web/status/${match[1]}`,
      };
    }
    return null;
  }

  if (host === "instagram.com") {
    const match = url.pathname.match(/^\/(?:[A-Za-z0-9._]{1,30}\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]{5,64})(?:\/|$)/);
    if (match) {
      const kind = match[1] === "reels" ? "reel" : match[1];
      return {
        platform: "instagram",
        id: match[2],
        canonicalUrl: `https://www.instagram.com/${kind}/${match[2]}/`,
      };
    }
    return null;
  }

  return null;
}

type Cached = { meta: SourceMeta; at: number };
const globalCache = globalThis as typeof globalThis & {
  __vioraMetaCache?: Map<string, Cached>;
};
const metaCache = globalCache.__vioraMetaCache ?? new Map<string, Cached>();
globalCache.__vioraMetaCache = metaCache;

function cleanText(value: string | undefined | null, max: number): string | null {
  if (!value) return null;
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, max) : null;
}

function extractWithYtDlp(source: ParsedSource): Promise<SourceMeta> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      ytDlpPath(),
      [
        "--js-runtimes", "node",
        "--no-playlist",
        "--skip-download",
        "--socket-timeout", "15",
        ...ytCookiesArgs(),
        "--dump-single-json",
        source.canonicalUrl,
      ],
      { env: spawnEnv() }
    );

    let stdout = "";
    let settled = false;
    const timer = setTimeout(() => {
      settled = true;
      child.kill("SIGKILL");
      reject(new Error("timeout"));
    }, 40_000);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(`yt-dlp exited with ${code}`));
        return;
      }
      try {
        const info = JSON.parse(stdout) as {
          title?: string;
          description?: string;
          uploader?: string;
          channel?: string;
          uploader_id?: string;
          duration?: number;
          thumbnail?: string;
          formats?: Array<{ height?: number | null }>;
        };
        const maxHeight = (info.formats ?? []).reduce(
          (max, f) => Math.max(max, f.height ?? 0),
          0
        );
        const rawTitle =
          source.platform === "instagram"
            ? info.description || info.title
            : info.title || info.description;
        const fallbackTitle =
          source.platform === "youtube"
            ? "Vídeo do YouTube"
            : source.platform === "twitter"
              ? "Vídeo do X (Twitter)"
              : "Vídeo do Instagram";
        resolve({
          platform: source.platform,
          id: source.id,
          title: cleanText(rawTitle, 180) ?? fallbackTitle,
          author: cleanText(info.channel ?? info.uploader ?? info.uploader_id, 120),
          thumbnail: info.thumbnail ?? null,
          duration: info.duration ? Math.round(info.duration) : null,
          maxHeight: maxHeight > 0 ? maxHeight : null,
        });
      } catch {
        reject(new Error("parse error"));
      }
    });
  });
}

async function youtubeOEmbed(videoId: string): Promise<SourceMeta> {
  const res = await fetch(
    `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}&format=json`,
    { signal: AbortSignal.timeout(10_000) }
  );
  if (!res.ok) throw new Error(`oembed ${res.status}`);
  const data = (await res.json()) as {
    title?: string;
    author_name?: string;
  };
  return {
    platform: "youtube",
    id: videoId,
    title: data.title ?? "Vídeo do YouTube",
    author: data.author_name ?? null,
    thumbnail: thumbnailFor(videoId),
    duration: null,
    maxHeight: null,
    degraded: true,
  };
}

async function twitterOEmbed(source: ParsedSource): Promise<SourceMeta> {
  const res = await fetch(
    `https://publish.twitter.com/oembed?url=${encodeURIComponent(source.canonicalUrl)}&omit_script=true`,
    { signal: AbortSignal.timeout(10_000) }
  );
  if (!res.ok) throw new Error(`oembed ${res.status}`);
  const data = (await res.json()) as { author_name?: string; html?: string };
  const text = cleanText(data.html?.replace(/<[^>]+>/g, " "), 180);
  return {
    platform: "twitter",
    id: source.id,
    title: text ?? "Vídeo do X (Twitter)",
    author: cleanText(data.author_name, 120),
    thumbnail: null,
    duration: null,
    maxHeight: null,
    degraded: true,
  };
}

function degradedMeta(source: ParsedSource): SourceMeta {
  return {
    platform: source.platform,
    id: source.id,
    title:
      source.platform === "twitter" ? "Vídeo do X (Twitter)" : "Vídeo do Instagram",
    author: null,
    thumbnail: null,
    duration: null,
    maxHeight: null,
    degraded: true,
  };
}

export async function fetchSourceMeta(source: ParsedSource): Promise<SourceMeta> {
  const key = `${source.platform}:${source.id}`;
  const cached = metaCache.get(key);
  const ttl = cached?.meta.degraded ? 45_000 : 10 * 60_000;
  if (cached && Date.now() - cached.at < ttl) return cached.meta;

  await Promise.race([ensureTools(), new Promise((r) => setTimeout(r, 8_000))]);

  let meta: SourceMeta | null = null;
  try {
    meta = await extractWithYtDlp(source);
  } catch {
    meta = null;
  }

  if (!meta && source.platform === "youtube") {
    try {
      meta = await youtubeOEmbed(source.id);
    } catch {
      meta = null;
    }
    if (!meta) {
      throw new Error(
        "Não foi possível obter informações deste vídeo. Ele pode ser privado, restrito por idade ou o link está incorreto."
      );
    }
  }

  if (!meta && source.platform === "twitter") {
    try {
      meta = await twitterOEmbed(source);
    } catch {
      meta = degradedMeta(source);
    }
  }

  if (!meta) meta = degradedMeta(source);

  if (source.platform === "youtube") meta.thumbnail = thumbnailFor(source.id);

  metaCache.set(key, { meta, at: Date.now() });
  return meta;
}