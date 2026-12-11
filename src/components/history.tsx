"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clapperboard,
  Download,
  History as HistoryIcon,
  Loader2,
  Music2,
  RefreshCw,
  Smile,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  expiresIn,
  formatBytes,
  isActiveStatus,
  timeAgo,
  type SerializedJob,
} from "@/lib/formats";
import { PlatformIcon, platformColor } from "@/components/brand-icons";
import { PlatformThumb } from "@/components/platform-thumb";
import { usePreferences } from "@/lib/preferences";

export function History({ refreshKey }: { refreshKey: number }) {
  const { lang } = usePreferences();
  const [jobs, setJobs] = useState<SerializedJob[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const limitRef = useRef(10);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/jobs?limit=${limitRef.current}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { jobs: SerializedJob[]; total: number };
      setJobs(data.jobs);
      setTotal(data.total ?? data.jobs.length);
      setLoaded(true);
    } catch {
      return;
    }
  }, []);

  const loadMore = async () => {
    setLoadingMore(true);
    limitRef.current += 10;
    await load();
    setLoadingMore(false);
  };

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const hasActive = jobs.some((j) => isActiveStatus(j.status));

  useEffect(() => {
    if (!hasActive) return;
    const interval = setInterval(load, 2500);
    return () => clearInterval(interval);
  }, [hasActive, load]);

  const remove = async (id: string) => {
    setBusyId(id);
    try {
      await fetch(`/api/jobs/${id}`, { method: "DELETE" });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  if (loaded && jobs.length === 0) return null;

  return (
    <section className="mt-10">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-zinc-200">
          <HistoryIcon className="h-4 w-4 text-orange-300" />
          {lang === "en" ? "Your conversions" : "Suas conversões"}
          <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-normal text-zinc-500">
            {lang === "en" ? "private · 6h vault" : "privadas · cofre de 6 h"}
          </span>
        </h2>
        <button
          onClick={() => void load()}
          className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1 text-[11px] text-zinc-400 transition hover:bg-white/5 hover:text-zinc-200"
        >
          <RefreshCw className="h-3 w-3" /> {lang === "en" ? "refresh" : "atualizar"}
        </button>
      </div>

      {!loaded ? (
        <div className="card-glass flex items-center justify-center gap-2 p-6 text-xs text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" />{" "}
          {lang === "en" ? "Loading history…" : "Carregando histórico…"}
        </div>
      ) : (
        <ul className="space-y-2">
          {jobs.map((job) => {
            const active = isActiveStatus(job.status);
            return (
              <li
                key={job.id}
                className="card-glass flex items-center gap-3 p-3 transition hover:border-white/20"
              >
                <PlatformThumb
                  src={job.thumbnail}
                  alt=""
                  platform={job.platform}
                  className="hidden h-12 w-20 shrink-0 rounded-md sm:flex"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-zinc-100" title={job.title}>
                    {job.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                    <PlatformIcon
                      platform={job.platform}
                      className={`h-3 w-3 shrink-0 ${platformColor(job.platform)}`}
                    />
                    <span className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-zinc-300">
                      {job.mode === "video" ? (
                        <Clapperboard className="h-3 w-3" />
                      ) : job.mode === "audio" ? (
                        <Music2 className="h-3 w-3" />
                      ) : (
                        <Smile className="h-3 w-3" />
                      )}
                      {job.format.toUpperCase()}
                      {job.quality !== "best" && (
                        <span className="text-zinc-500">
                          · {job.mode === "video" ? `${job.quality}p` : `${job.quality}k`}
                        </span>
                      )}
                    </span>
                    <span>{timeAgo(job.createdAt, lang)}</span>
                    {job.status === "ready" && (
                      <>
                        <span className="text-zinc-600">·</span>
                        <span>{formatBytes(job.fileSize)}</span>
                        <span className="text-zinc-600">·</span>
                        <span className="text-amber-300/80">{expiresIn(job.expiresAt, lang)}</span>
                      </>
                    )}
                    {active && (
                      <span className="flex items-center gap-1 text-orange-300">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        {job.progress}% —{" "}
                        {job.stage ?? (lang === "en" ? "processing" : "processando")}
                      </span>
                    )}
                    {job.status === "failed" && (
                      <span className="truncate text-red-300/80" title={job.error ?? ""}>
                        {job.error}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {job.status === "ready" && (
                    <>
                      <span className="hidden items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/5 px-2 py-0.5 text-[11px] font-medium text-emerald-300 sm:flex">
                        <CheckCircle2 className="h-3 w-3" />{" "}
                        {lang === "en" ? "ready" : "pronto"}
                      </span>
                      <a
                        href={`/api/download/${job.id}`}
                        download
                        className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 px-3 py-1.5 text-xs font-semibold text-white shadow-md shadow-orange-500/20 transition hover:brightness-110"
                      >
                        <Download className="h-3.5 w-3.5" />{" "}
                        {lang === "en" ? "Download" : "Baixar"}
                      </a>
                    </>
                  )}
                  {job.status === "failed" && (
                    <span className="flex items-center gap-1 rounded-full border border-red-400/25 bg-red-500/5 px-2 py-0.5 text-[11px] font-medium text-red-300">
                      <XCircle className="h-3 w-3" />{" "}
                      {lang === "en" ? "failed" : "falhou"}
                    </span>
                  )}
                  {job.status === "expired" && (
                    <span className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-zinc-500">
                      {lang === "en" ? "expired" : "expirado"}
                    </span>
                  )}
                  <button
                    onClick={() => void remove(job.id)}
                    disabled={active || busyId === job.id}
                    title={
                      active
                        ? lang === "en"
                          ? "Wait for conversion to finish"
                          : "Aguarde a conversão terminar"
                        : lang === "en"
                          ? "Remove from vault"
                          : "Remover do cofre"
                    }
                    className="rounded-lg border border-white/10 p-1.5 text-zinc-500 transition hover:bg-red-500/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busyId === job.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {loaded && jobs.length < total && (
        <div className="mt-4 text-center">
          <button
            onClick={() => void loadMore()}
            disabled={loadingMore}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/5 disabled:opacity-50"
          >
            {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {lang === "en"
              ? `Show more (${jobs.length} of ${total})`
              : `Mostrar mais (${jobs.length} de ${total})`}
          </button>
        </div>
      )}
    </section>
  );
}
