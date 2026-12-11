export type Mode = "video" | "audio" | "sticker";

export type Platform = "youtube" | "twitter" | "instagram";

export function platformLabel(platform: Platform): string {
  switch (platform) {
    case "youtube":
      return "YouTube";
    case "twitter":
      return "X (Twitter)";
    case "instagram":
      return "Instagram";
  }
}

export function detectPlatform(input: string): Platform | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return "youtube";
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const host = url.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
    if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com" || host.endsWith(".youtube.com")) return "youtube";
    if (host === "twitter.com" || host === "x.com") return "twitter";
    if (host === "instagram.com") return "instagram";
  } catch {
  }
  return null;
}

export type FormatInfo = {
  id: string;
  label: string;
  description: string;
  descriptionEn: string;
  lossless?: boolean;
};

export const VIDEO_FORMATS: FormatInfo[] = [
  {
    id: "mp4",
    label: "MP4",
    description: "O mais compatível — toca em qualquer lugar",
    descriptionEn: "Most compatible — plays everywhere",
  },
  {
    id: "webm",
    label: "WEBM",
    description: "Leve e moderno — VP9 + Opus",
    descriptionEn: "Lightweight and modern — VP9 + Opus",
  },
  {
    id: "mkv",
    label: "MKV",
    description: "Container flexível — qualidade máxima",
    descriptionEn: "Flexible container — maximum quality",
  },
];

export const AUDIO_FORMATS: FormatInfo[] = [
  {
    id: "mp3",
    label: "MP3",
    description: "Universal — música, podcast e carrinho de som",
    descriptionEn: "Universal — music, podcasts and car audio",
  },
  {
    id: "m4a",
    label: "M4A",
    description: "AAC nativo do YouTube, conversão rapidíssima",
    descriptionEn: "Native AAC stream, ultra-fast conversion",
  },
  {
    id: "opus",
    label: "OPUS",
    description: "A melhor qualidade por bitrate",
    descriptionEn: "Best audio quality per bitrate",
  },
  {
    id: "wav",
    label: "WAV",
    description: "Sem compressão — ideal para edição",
    descriptionEn: "Uncompressed — ideal for editing",
    lossless: true,
  },
  {
    id: "flac",
    label: "FLAC",
    description: "Sem perdas e menor que WAV",
    descriptionEn: "Lossless and smaller than WAV",
    lossless: true,
  },
];

export const STICKER_FORMATS: FormatInfo[] = [
  {
    id: "webp",
    label: "WEBP",
    description: "Figurinha animada 512px — pronta para o WhatsApp",
    descriptionEn: "Animated 512px sticker — ready for WhatsApp",
  },
  {
    id: "gif",
    label: "GIF",
    description: "Animação em loop — compatível com tudo",
    descriptionEn: "Looping animation — works everywhere",
  },
];

export type StickerFit = "blur" | "crop";

export const STICKER_FITS: {
  id: StickerFit;
  label: string;
  labelEn: string;
  hint: string;
  hintEn: string;
}[] = [
  {
    id: "blur",
    label: "Fundo desfocado",
    labelEn: "Blurred background",
    hint: "preenche o quadrado sem cortar",
    hintEn: "fills the square without cropping",
  },
  {
    id: "crop",
    label: "Cortar centro",
    labelEn: "Center crop",
    hint: "corta as laterais",
    hintEn: "crops the edges",
  },
];

export const STICKER_MAX_SECONDS = 10;

export type QualityInfo = {
  id: string;
  label: string;
  labelEn?: string;
  hint?: string;
  hintEn?: string;
  height?: number;
};

export const VIDEO_QUALITIES: QualityInfo[] = [
  { id: "best", label: "Melhor disponível", labelEn: "Best available", hint: "até 8K", hintEn: "up to 8K" },
  { id: "2160", label: "2160p", hint: "4K", hintEn: "4K", height: 2160 },
  { id: "1440", label: "1440p", hint: "2K", hintEn: "2K", height: 1440 },
  { id: "1080", label: "1080p", hint: "Full HD", hintEn: "Full HD", height: 1080 },
  { id: "720", label: "720p", hint: "HD", hintEn: "HD", height: 720 },
  { id: "480", label: "480p", hint: "médio", hintEn: "medium", height: 480 },
  { id: "360", label: "360p", hint: "leve", hintEn: "light", height: 360 },
];

export const AUDIO_QUALITIES: QualityInfo[] = [
  { id: "best", label: "Melhor disponível", labelEn: "Best available" },
  { id: "320", label: "320 kbps", hint: "máxima", hintEn: "max" },
  { id: "256", label: "256 kbps" },
  { id: "192", label: "192 kbps", hint: "boa", hintEn: "good" },
  { id: "128", label: "128 kbps", hint: "leve", hintEn: "light" },
];

export function formatsFor(mode: Mode): FormatInfo[] {
  if (mode === "video") return VIDEO_FORMATS;
  if (mode === "audio") return AUDIO_FORMATS;
  return STICKER_FORMATS;
}

export function qualitiesFor(mode: Mode): QualityInfo[] {
  if (mode === "video") return VIDEO_QUALITIES;
  if (mode === "audio") return AUDIO_QUALITIES;
  return [{ id: "best", label: "Otimizado", labelEn: "Optimized", hint: "automático", hintEn: "auto" }];
}

export function isStickerMode(mode: string): boolean {
  return mode === "sticker";
}

export function isLossless(format: string): boolean {
  return format === "wav" || format === "flac";
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 120)
    .trim();
  return cleaned || "video";
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "—";
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

export function timeAgo(dateIso: string, lang: "pt" | "en" = "pt"): string {
  const diff = Date.now() - new Date(dateIso).getTime();
  const min = Math.floor(diff / 60000);
  if (lang === "en") {
    if (min < 1) return "just now";
    if (min < 60) return `${min}m ago`;
    const h = Math.floor(min / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  }
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  return `há ${Math.floor(h / 24)} d`;
}

export function expiresIn(dateIso: string, lang: "pt" | "en" = "pt"): string {
  const diff = new Date(dateIso).getTime() - Date.now();
  if (diff <= 0) return lang === "en" ? "expired" : "expirado";
  const min = Math.floor(diff / 60000);
  if (lang === "en") {
    if (min < 60) return `expires in ${Math.max(min, 1)}m`;
    const h = Math.floor(min / 60);
    return `expires in ${h}h`;
  }
  if (min < 60) return `expira em ${Math.max(min, 1)} min`;
  const h = Math.floor(min / 60);
  return `expira em ${h} h`;
}

export type SerializedJob = {
  id: string;
  platform: Platform;
  videoId: string;
  url: string;
  title: string;
  author: string | null;
  thumbnail: string | null;
  duration: number | null;
  mode: Mode;
  format: string;
  quality: string;
  filename: string;
  status: "queued" | "downloading" | "converting" | "ready" | "failed" | "expired";
  progress: number;
  stage: string | null;
  fileSize: number | null;
  error: string | null;
  createdAt: string;
  expiresAt: string;
};

export function isActiveStatus(status: string): boolean {
  return status === "queued" || status === "downloading" || status === "converting";
}
