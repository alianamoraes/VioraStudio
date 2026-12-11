"use client";

import { Globe, Moon, Sun } from "lucide-react";
import { usePreferences } from "@/lib/preferences";

export function HeaderControls() {
  const { lang, toggleLang, theme, toggleTheme } = usePreferences();

  return (
    <div className="flex items-center gap-0.5">
      <button
        type="button"
        onClick={toggleLang}
        title={lang === "pt" ? "Switch to English" : "Mudar para Português"}
        aria-label={lang === "pt" ? "Switch to English" : "Mudar para Português"}
        className="flex h-8 items-center gap-1 rounded-full px-1.5 text-[11px] font-semibold text-zinc-100 transition-colors duration-200 hover:bg-white/[0.08] hover:text-white md:h-7 md:px-2"
      >
        <Globe className="h-3 w-3 text-orange-400" />
        <span className="font-mono uppercase">{lang === "pt" ? "PT" : "EN"}</span>
      </button>

      <button
        type="button"
        onClick={toggleTheme}
        title={
          theme === "dark"
            ? lang === "pt"
              ? "Ativar modo claro"
              : "Switch to light mode"
            : lang === "pt"
              ? "Ativar modo escuro"
              : "Switch to dark mode"
        }
        aria-label={theme === "dark" ? "Light mode" : "Dark mode"}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-100 transition-colors duration-200 hover:bg-white/[0.08] hover:text-white md:h-7 md:w-7"
      >
        {theme === "dark" ? (
          <Sun className="h-4 w-4 text-amber-300 md:h-3.5 md:w-3.5" />
        ) : (
          <Moon className="h-4 w-4 text-orange-500 md:h-3.5 md:w-3.5" />
        )}
      </button>
    </div>
  );
}
