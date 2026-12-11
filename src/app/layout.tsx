import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import { PreferencesProvider } from "@/lib/preferences";
import "./globals.css";

export const metadata: Metadata = {
  title: "VioraStudio — Baixe vídeos e crie figurinhas do YouTube, X e Instagram",
  description:
    "Cole o link do YouTube, X (Twitter) ou Instagram, escolha vídeo, áudio ou figurinha animada para WhatsApp (MP4, MP3, WEBM, MKV, M4A, OPUS, WAV, FLAC, WEBP, GIF), qualidade e nome do arquivo.",
};

export const viewport: Viewport = {
  themeColor: "#060609",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" data-theme="dark">
      <body className="font-sans antialiased">
        <PreferencesProvider>{children}</PreferencesProvider>
      </body>
    </html>
  );
}
