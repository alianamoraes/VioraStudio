"use client";

import { useState } from "react";
import { ChevronDown, Clapperboard, Music2, Sticker } from "lucide-react";
import Converter from "@/components/converter";
import { usePreferences } from "@/lib/preferences";

type Panel = "media" | "sticker";

export default function ConverterHub() {
  const [open, setOpen] = useState<Panel | null>("media");
  const { lang } = usePreferences();

  const panels = [
    {
      id: "media" as const,
      title: lang === "en" ? "Video & Audio" : "Vídeo & Áudio",
      description:
        lang === "en"
          ? "MP4, MP3 and other formats"
          : "MP4, MP3 e outros formatos",
      icon: Clapperboard,
      withNote: true,
    },
    {
      id: "sticker" as const,
      title: lang === "en" ? "Stickers & GIF" : "Figurinhas & GIF",
      description:
        lang === "en"
          ? "X GIFs for WhatsApp"
          : "GIFs do X pro WhatsApp",
      icon: Sticker,
      withNote: false,
    },
  ];

  const toggle = (id: Panel) => {
    setOpen((prev) => (prev === id ? null : id));
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="studio-window p-3.5 sm:p-6">
        <div className="mb-3.5 flex items-center justify-between sm:mb-4">
          <div className="flex items-center gap-2 pl-1">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.8)]" />
          </div>
          <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-zinc-300">
            VioraStudio
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
          {panels.map((panel) => {
            const active = open === panel.id;
            const Icon = panel.icon;
            return (
              <button
                key={panel.id}
                type="button"
                aria-expanded={active}
                onClick={() => toggle(panel.id)}
                className={`group relative flex flex-col gap-2.5 p-3 text-left active:scale-[0.985] sm:flex-row sm:items-center sm:gap-3.5 sm:p-4 ${
                  active ? "studio-tab-active" : "studio-tab hover:border-white/20"
                }`}
              >
                <div className="flex w-full items-center justify-between sm:w-auto">
                  <span
                    className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 sm:h-12 sm:w-12 ${
                      active
                        ? "bg-gradient-to-br from-red-500 via-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30"
                        : "border border-white/10 bg-white/[0.04] text-zinc-400 group-hover:text-zinc-200"
                    }`}
                  >
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                    {panel.withNote && !active && (
                      <Music2 className="-ml-0.5 h-3 w-3 opacity-75" />
                    )}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-300 sm:hidden ${
                      active ? "rotate-180 text-orange-300" : ""
                    }`}
                  />
                </div>

                <span className="min-w-0 flex-1">
                  <span
                    className={`block font-display text-[13px] font-bold leading-snug sm:text-base ${
                      active ? "text-zinc-50" : "text-zinc-100"
                    }`}
                  >
                    {panel.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-zinc-400 sm:text-xs">
                    {panel.description}
                  </span>
                </span>

                <ChevronDown
                  className={`hidden h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-300 sm:block sm:h-5 sm:w-5 ${
                    active ? "rotate-180 text-orange-300" : ""
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div
          className={`grid transition-all duration-400 ease-out ${
            open !== null
              ? "mt-4 grid-rows-[1fr] opacity-100 sm:mt-5"
              : "mt-0 grid-rows-[0fr] opacity-0 pointer-events-none"
          }`}
        >
          <div className="overflow-hidden">
            {open === "media" && <Converter variant="media" key="media" />}
            {open === "sticker" && <Converter variant="sticker" key="sticker" />}
          </div>
        </div>
      </div>
    </div>
  );
}
