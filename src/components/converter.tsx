"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  CheckCircle2,
  Clapperboard,
  ClipboardPaste,
  Clock3,
  Download,
  HardDrive,
  Link2,
  Loader2,
  Minus,
  Music2,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sticker,
  TriangleAlert,
  Wand2,
  X,
  XCircle,
} from "lucide-react";
import {
  detectPlatform,
  formatsFor,
  formatBytes,
  formatDuration,
  isLossless,
  platformLabel,
  qualitiesFor,
  sanitizeFilename,
  STICKER_FITS,
  STICKER_MAX_SECONDS,
  type Mode,
  type Platform,
  type SerializedJob,
  type StickerFit,
} from "@/lib/formats";
import { History } from "@/components/history";
import { PlatformIcon, platformColor } from "@/components/brand-icons";
import { PlatformThumb } from "@/components/platform-thumb";
import { usePreferences } from "@/lib/preferences";

type Meta = {
  platform: Platform;
  id: string;
  title: string;
  author: string | null;
  thumbnail: string | null;
  duration: number | null;
  maxHeight: number | null;
  degraded?: boolean;
};

type Phase = "idle" | "loading" | "configure" | "processing" | "ready" | "failed";

const inputBase =
  "w-full rounded-xl border border-white/10 bg-[#0d0d13]/90 px-4 py-3 text-base sm:text-sm text-zinc-100 placeholder:text-zinc-500 outline-none transition focus:border-orange-400/60 focus:ring-2 focus:ring-orange-400/20";

export default function Converter({ variant = "media" }: { variant?: "media" | "sticker" }) {
  const { lang } = usePreferences();
  const en = lang === "en";
  const [phase, setPhase] = useState<Phase>("idle");
  const [url, setUrl] = useState("");
  const [meta, setMeta] = useState<Meta | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(variant === "sticker" ? "sticker" : "video");
  const [format, setFormat] = useState(variant === "sticker" ? "webp" : "mp4");
  const [fit, setFit] = useState<StickerFit>("blur");
  const [trimStart, setTrimStart] = useState(0);
  const [quality, setQuality] = useState("best");
  const [filename, setFilename] = useState("");
  const [job, setJob] = useState<SerializedJob | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const jobId = job?.id;
  const detected = detectPlatform(url);

  const scrollCardIntoView = useCallback(() => {
    if (typeof window === "undefined" || window.innerWidth >= 768) return;
    requestAnimationFrame(() => {
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }, []);

  useEffect(() => {
    if (phase !== "processing" || !jobId) return;
    let cancelled = false;
    let misses = 0;
    const started = Date.now();
    const giveUp = (message: string) => {
      if (cancelled) return;
      setActionError(message);
      setPhase("failed");
      scrollCardIntoView();
    };
    const tick = async () => {
      try {
        const res = await fetch(`/api/jobs/${jobId}`, {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (cancelled) return;
        if (!res.ok) {
          misses += 1;
          if (misses >= 4) {
            giveUp(
              en
                ? "The conversion was sent, but this browser could not keep the session needed to follow it. This often happens in an embedded preview. Try again, or cancel."
                : "A conversão foi enviada, mas este navegador não guardou a sessão para acompanhar o andamento. Isso é comum na prévia embutida. Tente de novo ou cancele."
            );
          }
          return;
        }
        misses = 0;
        const data = (await res.json()) as { job: SerializedJob };
        if (cancelled) return;
        setJob(data.job);
        if (
          data.job.status === "queued" &&
          data.job.progress === 0 &&
          Date.now() - started > 20_000
        ) {
          giveUp(
            en
              ? "The server accepted the request but did not start processing. Nothing was downloaded. Try again."
              : "O servidor recebeu o pedido, mas o processamento não começou. Nada foi baixado. Tente de novo."
          );
          return;
        }
        if (data.job.status === "ready") {
          setPhase("ready");
          setRefreshKey((k) => k + 1);
          scrollCardIntoView();
        } else if (data.job.status === "failed" || data.job.status === "expired") {
          setPhase("failed");
          setRefreshKey((k) => k + 1);
          scrollCardIntoView();
        }
      } catch {
        misses += 1;
        if (misses >= 4) {
          giveUp(
            en
              ? "Lost contact with the server while waiting. Nothing was confirmed as downloaded. Try again."
              : "Perdi o contato com o servidor durante a espera. Nada foi confirmado como baixado. Tente de novo."
          );
        }
      }
    };
    const interval = setInterval(tick, 1200);
    void tick();
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [phase, jobId, scrollCardIntoView, en]);

  useEffect(() => {
    if (mode !== "video" || !meta?.maxHeight || quality === "best") return;
    const h = parseInt(quality, 10);
    if (Number.isFinite(h) && h > meta.maxHeight) setQuality("best");
  }, [mode, meta, quality]);

  const switchMode = (next: Mode) => {
    if (variant === "sticker") return;
    setMode(next);
    if (next === "video") setFormat("mp4");
    else if (next === "audio") setFormat("mp3");
    else setFormat("webp");
    setQuality("best");
  };

  const pasteUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text.trim());
        urlInputRef.current?.focus();
      }
    } catch {
      urlInputRef.current?.focus();
    }
  };

  const fetchMeta = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!url.trim() || phase === "loading") return;
    setPhase("loading");
    setMetaError(null);
    setActionError(null);
    try {
      const res = await fetch("/api/metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? (en ? "Failed to fetch content." : "Falha ao buscar o conteúdo."));
      const m = data.meta as Meta;
      setMeta(m);
      setFilename(sanitizeFilename(m.title));
      setJob(null);
      setPhase("configure");
      scrollCardIntoView();
    } catch (err) {
      setMetaError(err instanceof Error ? err.message : en ? "Unexpected error." : "Erro inesperado.");
      setPhase("idle");
    }
  };

  const startConversion = async () => {
    if (!meta) return;
    setActionError(null);
    setPhase("processing");
    setJob(null);
    scrollCardIntoView();
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          mode,
          format,
          quality,
          ...(mode === "sticker" ? { fit, trimStart } : {}),
          filename: filename.trim() || meta.title,
          meta: {
            title: meta.title,
            author: meta.author,
            duration: meta.duration,
            thumbnail: meta.thumbnail,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? (en ? "Could not start conversion." : "Não foi possível iniciar a conversão."));
      setJob(data.job as SerializedJob);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : en ? "Unexpected error." : "Erro inesperado.");
      setPhase("configure");
    }
  };

  const resetAll = useCallback(() => {
    setPhase("idle");
    setUrl("");
    setMeta(null);
    setJob(null);
    setMetaError(null);
    setActionError(null);
    setMode(variant === "sticker" ? "sticker" : "video");
    setFormat(variant === "sticker" ? "webp" : "mp4");
    setFit("blur");
    setTrimStart(0);
    setQuality("best");
    setFilename("");
    setRefreshKey((k) => k + 1);
  }, [variant]);

  const step = phase === "idle" || phase === "loading" ? 1 : phase === "configure" ? 2 : 3;
  const formats = formatsFor(mode);
  const qualities = qualitiesFor(mode);
  const losslessAudio = mode === "audio" && isLossless(format);
  const processing = phase === "processing";
  const progress = job?.progress ?? 2;

  const stageSteps = [
    {
      label: en
        ? `Downloading ${meta ? `from ${platformLabel(meta.platform)}` : "from source"}`
        : `Baixando ${meta ? `do ${platformLabel(meta.platform)}` : "da fonte"}`,
      icon: ArrowDownToLine,
      done: progress >= 90 || job?.status === "converting" || job?.status === "ready",
      active: job?.status === "downloading" || job?.status === "queued" || !job,
    },
    {
      label:
        mode === "sticker"
          ? en
            ? "Creating sticker"
            : "Criando figurinha"
          : en
            ? `Converting (${format.toUpperCase()})`
            : `Convertendo (${format.toUpperCase()})`,
      icon: Wand2,
      done: job?.status === "ready",
      active: job?.status === "converting",
    },
    {
      label: en ? "Saving to vault" : "Salvando no cofre",
      icon: HardDrive,
      done: job?.status === "ready",
      active: job?.status === "ready" ? false : (job?.progress ?? 0) >= 97,
    },
  ];

  return (
    <div ref={cardRef} className="w-full scroll-mt-20">
      <div className="mb-4 flex items-center justify-center gap-1.5 text-xs font-medium sm:gap-3">
        {[
          { n: 1, label: en ? "Paste link" : "Cole o link", icon: Link2 },
          { n: 2, label: en ? "Choose format" : "Escolha o formato", icon: Settings2 },
          { n: 3, label: en ? "Download from vault" : "Baixe do cofre", icon: Download },
        ].map(({ n, label, icon: Icon }, i) => {
          const isCurrent = step === n;
          const isDone = step > n;
          return (
            <div key={n} className="flex items-center gap-1.5 sm:gap-3">
              {i > 0 && (
                <div className="h-px w-4 overflow-hidden bg-white/10 sm:w-10">
                  <div
                    className={`h-full bg-gradient-to-r from-orange-400 to-amber-400 transition-all duration-500 ${
                      step > i ? "w-full" : "w-0"
                    }`}
                  />
                </div>
              )}
              <div
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition-all duration-300 ${
                  isCurrent
                    ? "border-orange-400/50 bg-orange-400/12 text-orange-300"
                    : isDone
                      ? "border-emerald-400/30 bg-emerald-400/5 text-emerald-300"
                      : "border-white/10 bg-white/[0.025] text-zinc-500"
                }`}
              >
                {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                <span className={isCurrent ? "inline" : "hidden sm:inline"}>{label}</span>
                {!isCurrent && <span className="sm:hidden">{n}</span>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="studio-inner-card relative overflow-hidden p-4 sm:p-6">
        {(phase === "idle" || phase === "loading") && (
          <form onSubmit={fetchMeta} className="animate-stage relative space-y-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`yt-url-${variant}`} className="block font-display text-base font-semibold text-zinc-100 sm:text-lg">
                {variant === "sticker"
                  ? en
                    ? "Paste the GIF or video link"
                    : "Cole o link do GIF ou vídeo"
                  : en
                    ? "Paste the video link"
                    : "Cole o link do vídeo"}
              </label>
              <div className="flex items-center gap-2 text-zinc-500 sm:gap-2.5">
                {variant === "sticker" ? (
                  <>
                    <XChip active={detected === "twitter"} />
                    <InstagramChip active={detected === "instagram"} />
                    <YouTubeChip active={detected === "youtube"} />
                  </>
                ) : (
                  <>
                    <YouTubeChip active={detected === "youtube"} />
                    <XChip active={detected === "twitter"} />
                    <InstagramChip active={detected === "instagram"} />
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
              <div className="studio-url-shell relative flex flex-1 items-center px-3.5 py-1.5">
                <Link2 className="mr-2.5 h-4 w-4 shrink-0 text-zinc-500" />
                <input
                  id={`yt-url-${variant}`}
                  ref={urlInputRef}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={
                    variant === "sticker"
                      ? "x.com/…/status/… · instagram.com/reel/… · youtube.com/watch?v=…"
                      : "youtube.com/watch?v=… · x.com/…/status/… · instagram.com/reel/…"
                  }
                  className="min-w-0 flex-1 bg-transparent py-2 text-base text-zinc-100 placeholder:text-zinc-500 outline-none sm:text-sm"
                  autoComplete="off"
                  spellCheck={false}
                />
                <div className="ml-2 flex shrink-0 items-center gap-1">
                  {url && (
                    <button
                      type="button"
                      onClick={() => {
                        setUrl("");
                        urlInputRef.current?.focus();
                      }}
                      aria-label={en ? "Clear link" : "Limpar link"}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200 active:scale-95"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={pasteUrl}
                    className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10 active:scale-95"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    {en ? "Paste" : "Colar"}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={!url.trim() || phase === "loading"}
                className="btn-search-pill flex min-h-[46px] shrink-0 items-center justify-center gap-2 px-6 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {phase === "loading" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> {en ? "Searching…" : "Buscando…"}
                  </>
                ) : (
                  <>
                    {en ? "Search" : "Buscar"} <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            {detected && (
              <p className="animate-stage flex items-center gap-1.5 text-xs text-zinc-400">
                <PlatformIcon platform={detected} className={`h-3.5 w-3.5 ${platformColor(detected)}`} />
                {en ? (
                  <>
                    <span className="font-medium text-zinc-200">{platformLabel(detected)}</span> link detected
                  </>
                ) : (
                  <>
                    Link do <span className="font-medium text-zinc-200">{platformLabel(detected)}</span> detectado
                  </>
                )}
              </p>
            )}
            {phase === "loading" && (
              <p className="animate-stage flex items-center gap-2 text-xs text-zinc-400">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-orange-300" />
                {en
                  ? "Reading title, author, duration and available qualities…"
                  : "Lendo título, autor, duração e as qualidades disponíveis…"}
              </p>
            )}
            {metaError && (
              <div className="animate-stage flex items-start gap-2.5 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {metaError}
              </div>
            )}
            <p className="text-xs leading-relaxed text-zinc-500">
              <span className="text-zinc-300">YouTube</span> (watch, youtu.be, Shorts) ·{" "}
              <span className="text-zinc-300">X/Twitter</span> ({en ? "video posts" : "posts com vídeo"}) ·{" "}
              <span className="text-zinc-300">Instagram</span> ({en ? "public reels & posts" : "reels e posts públicos"}).{" "}
              {en ? "No sign-up." : "Sem cadastro."}
            </p>
          </form>
        )}

        {meta && phase !== "idle" && phase !== "loading" && (
          <div className="animate-stage relative mb-5 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5 sm:gap-4 sm:p-3">
            <PlatformThumb
              src={meta.thumbnail}
              alt={meta.title}
              platform={meta.platform}
              className="h-16 w-24 shrink-0 rounded-lg sm:h-20 sm:w-36"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-semibold text-zinc-100 sm:text-base" title={meta.title}>
                {meta.title}
              </p>
              <p className="flex items-center gap-1.5 truncate text-xs text-zinc-400">
                <PlatformIcon platform={meta.platform} className={`h-3 w-3 shrink-0 ${platformColor(meta.platform)}`} />
                {meta.author ?? platformLabel(meta.platform)}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                {meta.duration && (
                  <span className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-zinc-300">
                    <Clock3 className="h-3 w-3" /> {formatDuration(meta.duration)}
                  </span>
                )}
                {meta.maxHeight && (
                  <span className="rounded-full bg-orange-400/10 px-2 py-0.5 font-medium text-orange-300">
                    {en ? `max ${meta.maxHeight}p` : `máx. ${meta.maxHeight}p`}
                  </span>
                )}
                <button
                  type="button"
                  onClick={resetAll}
                  className="ml-auto flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 text-zinc-400 transition hover:bg-white/5 hover:text-zinc-200 active:scale-95"
                >
                  <RotateCcw className="h-3 w-3" /> {en ? "change link" : "trocar link"}
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === "configure" && meta && (
          <div className="animate-stage relative space-y-5">
            {meta.degraded && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-400/5 px-4 py-3 text-xs leading-relaxed text-amber-200">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                {en
                  ? "Couldn't read all post details (the platform may require login or rate-limit requests). You can still try converting — public content usually works."
                  : "Não consegui ler todos os detalhes deste post (a plataforma pode estar exigindo login ou limitando o acesso). Você ainda pode tentar a conversão — conteúdo público costuma funcionar."}
              </div>
            )}

            {variant === "media" ? (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#0b0b10] p-1.5">
                {(
                  [
                    { id: "video", label: en ? "Video" : "Vídeo", icon: Clapperboard },
                    { id: "audio", label: en ? "Audio" : "Áudio", icon: Music2 },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => switchMode(id)}
                    className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition active:scale-[0.98] ${
                      mode === id
                        ? "bg-gradient-to-r from-red-500 via-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/20"
                        : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                    }`}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-3 text-sm text-emerald-100">
                <Sticker className="h-5 w-5 shrink-0 text-emerald-300" />
                <div>
                  <p className="font-medium text-emerald-200">
                    {en ? "Animated sticker" : "Figurinha animada"}
                  </p>
                  <p className="text-xs text-emerald-100/70">
                    {en
                      ? "Perfect for turning X/Twitter GIFs into WhatsApp stickers."
                      : "Perfeito para GIFs do X/Twitter virarem figurinha no WhatsApp."}
                  </p>
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {en ? "Format" : "Formato"}
              </p>
              <div className={`grid gap-2 ${mode === "video" ? "grid-cols-3" : mode === "audio" ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-2"}`}>
                {formats.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFormat(f.id);
                      if (isLossless(f.id)) setQuality("best");
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-left transition active:scale-[0.98] ${
                      format === f.id
                        ? "border-orange-400/60 bg-orange-400/10 ring-1 ring-orange-400/30"
                        : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
                    }`}
                  >
                    <span className={`block font-display text-sm font-bold ${format === f.id ? "text-orange-300" : "text-zinc-100"}`}>
                      {f.label}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-tight text-zinc-500">
                      {en ? f.descriptionEn : f.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {mode === "sticker" ? (
              <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-3 text-xs leading-relaxed text-emerald-200">
                {format === "webp" ? (
                  en ? (
                    <>
                      <span className="font-semibold">WhatsApp Sticker:</span> we generate an animated 512×512 WEBP,
                      trimmed up to 10s and optimized under 500 KB — ready to import into WhatsApp&apos;s sticker maker.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold">Figurinha para WhatsApp:</span> geramos um WEBP animado 512×512,
                      cortado para até 10 s e otimizado para ficar abaixo de 500 KB — é só baixar e importar no criador
                      de figurinhas.
                    </>
                  )
                ) : en ? (
                  <>
                    <span className="font-semibold">Animated GIF:</span> looping animation optimized for sharing (up to
                    ~12s). For WhatsApp stickers, choose WEBP.
                  </>
                ) : (
                  <>
                    <span className="font-semibold">GIF animado:</span> animação em loop, otimizada para compartilhar
                    (até ~12 s). Se quiser usar como figurinha no WhatsApp, escolha o formato WEBP.
                  </>
                )}
              </div>
            ) : !losslessAudio ? (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {mode === "video"
                    ? en
                      ? "Resolution"
                      : "Resolução"
                    : en
                      ? "Audio bitrate"
                      : "Bitrate do áudio"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {qualities.map((q) => {
                    const disabled =
                      mode === "video" && !!meta.maxHeight && !!q.height && q.height > meta.maxHeight;
                    const qLabel = en && q.labelEn ? q.labelEn : q.label;
                    const qHint = en && q.hintEn ? q.hintEn : q.hint;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => setQuality(q.id)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                          quality === q.id
                            ? "border-orange-400/60 bg-orange-400/15 text-orange-300"
                            : disabled
                              ? "cursor-not-allowed border-white/5 text-zinc-600 line-through"
                              : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25"
                        }`}
                        title={
                          disabled
                            ? en
                              ? "Above maximum resolution for this video"
                              : "Acima da resolução máxima deste conteúdo"
                            : undefined
                        }
                      >
                        {qLabel}
                        {qHint && <span className="ml-1 font-normal opacity-70">· {qHint}</span>}
                      </button>
                    );
                  })}
                </div>
                {mode === "video" && quality === "best" && (
                  <p className="mt-2 text-[11px] text-zinc-500">
                    {en
                      ? "We automatically grab the best video + audio tracks and merge them with zero quality loss."
                      : "Pegamos automaticamente a melhor faixa de vídeo + áudio e juntamos sem perda de qualidade."}
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-2.5 text-xs text-emerald-300">
                {en
                  ? `${format.toUpperCase()} is lossless — no need to pick a bitrate, quality is already at maximum.`
                  : `${format.toUpperCase()} é sem perdas — não precisa escolher bitrate, a qualidade é a máxima possível.`}
              </p>
            )}

            {mode === "sticker" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    {en ? "Square fit" : "Como encaixar no quadrado"}
                  </p>
                  <div className="grid gap-2">
                    {STICKER_FITS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFit(f.id)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition active:scale-[0.98] ${
                          fit === f.id
                            ? "border-orange-400/60 bg-orange-400/10"
                            : "border-white/10 bg-white/[0.03] hover:border-white/25"
                        }`}
                      >
                        <span className={`text-sm font-semibold ${fit === f.id ? "text-orange-300" : "text-zinc-200"}`}>
                          {en ? f.labelEn : f.label}
                        </span>
                        <span className="text-[11px] text-zinc-500">{en ? f.hintEn : f.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="sticker-trim"
                    className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-500"
                  >
                    {en ? "Start at (seconds)" : "Começar em (segundos)"}
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTrimStart((s) => Math.max(0, s - 1))}
                      aria-label={en ? "Decrease 1 second" : "Diminuir 1 segundo"}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-zinc-300 transition hover:bg-white/10 active:scale-95"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      id="sticker-trim"
                      type="number"
                      min={0}
                      max={60}
                      value={trimStart}
                      onChange={(e) => setTrimStart(Math.max(0, Math.min(60, Number(e.target.value) || 0)))}
                      className={`${inputBase} text-center font-mono`}
                    />
                    <button
                      type="button"
                      onClick={() => setTrimStart((s) => Math.min(60, s + 1))}
                      aria-label={en ? "Increase 1 second" : "Aumentar 1 segundo"}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-zinc-300 transition hover:bg-white/10 active:scale-95"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
                    {en
                      ? `Sticker takes up to ${STICKER_MAX_SECONDS}s from here — pick the best moment.`
                      : `A figurinha pega até ${STICKER_MAX_SECONDS}s a partir daqui — use para escolher o melhor momento.`}
                  </p>
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {en ? "File name" : "Nome do arquivo"}
              </p>
              <div className="relative">
                <input
                  value={filename}
                  onChange={(e) => setFilename(e.target.value.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ""))}
                  placeholder={en ? "my-video" : "meu-video"}
                  maxLength={120}
                  className={`${inputBase} pr-20`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-orange-400/10 px-2 py-1 font-mono text-xs font-semibold text-orange-300">
                  .{format}
                </span>
              </div>
            </div>

            {actionError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {actionError}
              </div>
            )}

            <button
              type="button"
              onClick={startConversion}
              disabled={!filename.trim()}
              className="btn-gradient flex min-h-[48px] w-full items-center justify-center gap-2 px-6 py-3.5 text-sm font-bold disabled:opacity-50"
            >
              <Wand2 className="h-4 w-4" />
              {en ? "Convert and save to vault" : "Converter e salvar no cofre"}
            </button>
          </div>
        )}

        {processing && (
          <div className="animate-stage relative space-y-5">
            <div className="flex items-end justify-between">
              <div>
                <p className="font-display text-lg font-semibold text-zinc-100">
                  {en ? "Processing…" : "Processando…"}
                </p>
                <p className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-300" />
                  {job?.stage ?? (en ? "Sending to queue…" : "Enviando para a fila…")}
                </p>
              </div>
              <span className="font-display text-3xl font-bold text-gradient">{progress}%</span>
            </div>

            <div className="h-3 overflow-hidden rounded-full border border-white/10 bg-[#0b0b10]">
              <div
                className="progress-bar h-full rounded-full transition-[width] duration-700 ease-out"
                style={{ width: `${Math.max(progress, 3)}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {stageSteps.map(({ label, icon: Icon, done, active }) => (
                <div
                  key={label}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-[11px] font-medium transition ${
                    done
                      ? "border-emerald-400/25 bg-emerald-400/5 text-emerald-300"
                      : active
                        ? "border-orange-400/40 bg-orange-400/10 text-orange-300"
                        : "border-white/5 bg-white/[0.02] text-zinc-600"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : active ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                  {label}
                </div>
              ))}
            </div>

            <p className="text-center text-[11px] text-zinc-500">
              {en
                ? "This can take from a few seconds to a couple of minutes. The bar only moves when the server reports real progress."
                : "Pode levar de alguns segundos a alguns minutos. A barra só anda quando o servidor informa um progresso real."}
            </p>
          </div>
        )}

        {phase === "ready" && job && (
          <div className="animate-stage relative space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 animate-pop items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/10">
              <CheckCircle2 className="h-7 w-7 text-emerald-400" />
            </div>
            <div>
              <p className="font-display text-xl font-bold text-zinc-100">
                {en ? "Ready! Saved in the vault 🎉" : "Pronto! Está no cofre 🎉"}
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                {en
                  ? "Converted and stored in our temporary vault. Download now — available for 6 hours in this browser only."
                  : "Convertido e guardado no drive temporário. Baixe agora — disponível por 6 horas, só neste navegador."}
              </p>
            </div>
            <div className="mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0b0b10] px-4 py-3">
              <HardDrive className="h-4 w-4 shrink-0 text-orange-300" />
              <span className="truncate font-mono text-sm text-zinc-200">
                {job.filename}.{job.format}
              </span>
              <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-zinc-400">
                {formatBytes(job.fileSize)}
              </span>
            </div>
            <a
              href={`/api/download/${job.id}`}
              download
              className="btn-gradient mx-auto flex w-full max-w-md items-center justify-center gap-2 px-6 py-4 text-base font-bold"
            >
              <Download className="h-5 w-5" /> {en ? "Download now" : "Baixar agora"}
            </a>
            <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setJob(null);
                  setPhase("configure");
                }}
                className="flex items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-2 text-zinc-300 transition hover:bg-white/5 active:scale-95"
              >
                <Settings2 className="h-3.5 w-3.5" />{" "}
                {en ? "Another format for this link" : "Outro formato deste conteúdo"}
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="flex items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-2 text-zinc-300 transition hover:bg-white/5 active:scale-95"
              >
                <RefreshCw className="h-3.5 w-3.5" /> {en ? "New link" : "Novo link"}
              </button>
            </div>
          </div>
        )}

        {phase === "failed" && (
          <div className="animate-stage relative space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-red-400/30 bg-red-500/10">
              <XCircle className="h-7 w-7 text-red-400" />
            </div>
            <div>
              <p className="font-display text-xl font-bold text-zinc-100">
                {en ? "Couldn't complete this time" : "Não deu desta vez"}
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
                {job?.error ?? actionError ?? (en ? "An error occurred during processing." : "Ocorreu um erro durante o processamento.")}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={startConversion}
                className="btn-gradient flex items-center gap-1.5 px-4 py-2.5 font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" /> {en ? "Try again" : "Tentar de novo"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setJob(null);
                  setPhase("configure");
                }}
                className="flex items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-2.5 text-zinc-300 transition hover:bg-white/5 active:scale-95"
              >
                <Settings2 className="h-3.5 w-3.5" />{" "}
                {en ? "Change format/quality" : "Mudar formato/qualidade"}
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="flex items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-2.5 text-zinc-300 transition hover:bg-white/5 active:scale-95"
              >
                <X className="h-3.5 w-3.5" /> {en ? "Cancel" : "Cancelar"}
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="mt-3.5 flex items-center justify-center gap-1.5 text-center text-[11px] text-zinc-500">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400/70" />
        {en
          ? "Download only content you created or have permission to use. Respect copyright."
          : "Baixe apenas conteúdo que você criou ou tem permissão para usar. Respeite os direitos autorais."}
      </p>

      <History refreshKey={refreshKey} />
    </div>
  );
}

function YouTubeChip({ active }: { active: boolean }) {
  return (
    <span className={`transition ${active ? "text-red-400 scale-110" : "opacity-50"}`}>
      <PlatformIcon platform="youtube" className="h-4.5 w-4.5" />
    </span>
  );
}

function XChip({ active }: { active: boolean }) {
  return (
    <span className={`transition ${active ? "text-zinc-100 scale-110" : "opacity-50"}`}>
      <PlatformIcon platform="twitter" className="h-4 w-4" />
    </span>
  );
}

function InstagramChip({ active }: { active: boolean }) {
  return (
    <span className={`transition ${active ? "text-pink-400 scale-110" : "opacity-50"}`}>
      <PlatformIcon platform="instagram" className="h-4.5 w-4.5" />
    </span>
  );
}
