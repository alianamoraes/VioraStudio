"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Lang = "pt" | "en";
export type Theme = "dark" | "light";

type PreferencesContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const PreferencesContext = createContext<PreferencesContextValue>({
  lang: "pt",
  setLang: () => {},
  toggleLang: () => {},
  theme: "dark",
  setTheme: () => {},
  toggleTheme: () => {},
});

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("pt");
  const [theme, setThemeState] = useState<Theme>("dark");

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("vs_lang");
      if (savedLang === "pt" || savedLang === "en") setLangState(savedLang);
      const savedTheme = localStorage.getItem("vs_theme");
      if (savedTheme === "dark" || savedTheme === "light") {
        setThemeState(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      } else {
        document.documentElement.dataset.theme = "dark";
      }
    } catch {
      return;
    }
  }, []);

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem("vs_lang", next);
      document.documentElement.lang = next === "en" ? "en" : "pt-BR";
    } catch {
      return;
    }
  };

  const setTheme = (next: Theme) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("vs_theme", next);
    } catch {
      return;
    }
  };

  const toggleLang = () => setLang(lang === "pt" ? "en" : "pt");
  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  return (
    <PreferencesContext.Provider
      value={{ lang, setLang, toggleLang, theme, setTheme, toggleTheme }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  return useContext(PreferencesContext);
}
