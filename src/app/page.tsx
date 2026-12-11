"use client";

import { useState } from "react";
import {
  ChevronDown,
  CloudUpload,
  Cookie,
  FileAudio2,
  FileVideo2,
  Link2,
  Lock,
  Menu,
  Plus,
  Settings2,
  ShieldCheck,
  Sticker,
  TimerReset,
  X,
} from "lucide-react";
import ConverterHub from "@/components/converter-hub";
import { PlatformIcon, VioraLogo } from "@/components/brand-icons";
import { HeaderControls } from "@/components/header-controls";
import { Reveal, ScrollProgress } from "@/components/reveal";
import { AUDIO_FORMATS, STICKER_FORMATS, VIDEO_FORMATS } from "@/lib/formats";
import { usePreferences } from "@/lib/preferences";

const HOW_IT_WORKS_PT = [
  {
    icon: Link2,
    title: "Cole o link",
    text: "YouTube (watch, youtu.be, Shorts), posts com vídeo do X/Twitter ou reels e posts públicos do Instagram. A gente lê título, autor, duração e qualidades na hora.",
  },
  {
    icon: Settings2,
    title: "Escolha tudo",
    text: "Vídeo completo, só o áudio ou figurinha animada, o formato (MP4, WEBM, MKV, MP3, M4A, OPUS, WAV, FLAC, WEBP, GIF), a qualidade e até o nome do arquivo.",
  },
  {
    icon: CloudUpload,
    title: "Baixe do cofre",
    text: "Nosso servidor busca a melhor qualidade, converte com ffmpeg e guarda o arquivo num drive temporário nosso. Você baixa direto de lá, na velocidade máxima.",
  },
];

const HOW_IT_WORKS_EN = [
  {
    icon: Link2,
    title: "Paste the link",
    text: "YouTube (watch, youtu.be, Shorts), X/Twitter video posts or public Instagram reels & posts. We read the title, author, duration and qualities right away.",
  },
  {
    icon: Settings2,
    title: "Choose everything",
    text: "Full video, audio only or animated sticker, format (MP4, WEBM, MKV, MP3, M4A, OPUS, WAV, FLAC, WEBP, GIF), quality and even the file name.",
  },
  {
    icon: CloudUpload,
    title: "Download from vault",
    text: "Our server fetches the best quality, converts with ffmpeg and stores the file in our temporary vault. You download straight from there at maximum speed.",
  },
];

const FAQ_PT = [
  {
    q: "É grátis mesmo?",
    a: "Sim. Sem plano pago, sem limite de conversões por dia e sem cadastro. O serviço se mantém simples de propósito.",
  },
  {
    q: "Qual é a qualidade máxima que consigo baixar?",
    a: "A melhor que o vídeo oferecer no YouTube — incluindo 1080p, 4K e até 8K quando existir. Como buscamos as faixas separadas de vídeo e áudio e juntamos com ffmpeg, você não fica limitado aos 720p dos conversores comuns. No áudio, o teto é 320 kbps (ou qualidade original em FLAC/WAV).",
  },
  {
    q: "Por que existe esse 'cofre' / drive temporário?",
    a: "Processar um vídeo em 4K leva alguns segundos ou minutos. Em vez de travar o seu navegador, o servidor faz o trabalho pesado, guarda o resultado num drive externo e te entrega um link direto. O arquivo fica disponível por 6 horas e depois é removido automaticamente.",
  },
  {
    q: "Posso escolher o nome do arquivo?",
    a: "Pode! Antes de converter, edite o campo 'Nome do arquivo'. A extensão certa (.mp4, .mp3…) é adicionada automaticamente de acordo com o formato escolhido.",
  },
  {
    q: "É permitido baixar qualquer vídeo?",
    a: "Não. Baixe apenas vídeos seus, com licença livre (Creative Commons, domínio público) ou que você tenha permissão do autor para usar. Respeite os direitos autorais e os termos das plataformas — a responsabilidade pelo uso é de quem baixa.",
  },
  {
    q: "Funciona com Shorts e links youtu.be?",
    a: "Sim, e também com links de celular (m.youtube.com) e YouTube Music. Playlists não são processadas — enviamos um vídeo por vez para garantir a qualidade.",
  },
  {
    q: "Vocês têm acesso ao meu Google Drive ou às minhas contas?",
    a: "Não, jamais. O 'drive/cofre temporário' fica no NOSSO servidor — é só o lugar onde guardamos o arquivo convertido por 6 horas. O site nunca pede login, senha ou permissão para o seu Google Drive, OneDrive, Instagram ou X. E tem mais: cada conversão fica presa a um cookie anônimo do seu navegador, então outros visitantes não conseguem ver nem baixar os seus arquivos.",
  },
  {
    q: "Todo post do X/Twitter e Instagram funciona?",
    a: "Só conteúdo público: posts com vídeo no X e reels/posts públicos no Instagram. Perfis privados ou protegidos, stories e posts que exigem login não funcionam (a plataforma bloqueia, e a gente mostra o motivo). Se o post não tiver vídeo, também avisamos.",
  },
  {
    q: "Dá para transformar GIF do X/Twitter em figurinha do WhatsApp?",
    a: "Sim. Cole o link do tweet, escolha o modo \"Figurinha\" e o formato WEBP. A gente baixa o vídeo, recorta para até 10 segundos, redimensiona para 512×512 e otimiza para ficar abaixo de 500 KB — o arquivo já sai pronto para importar no criador de figurinhas do WhatsApp. Se preferir só a animação, dá para baixar como GIF também.",
  },
];

const FAQ_EN = [
  {
    q: "Is it really free?",
    a: "Yes. No paid tier, no daily conversion limit and no sign-up. We keep it simple on purpose.",
  },
  {
    q: "What is the maximum quality I can download?",
    a: "The best the source video offers — including 1080p, 4K and up to 8K when available. Because we fetch separate video and audio tracks and merge them with ffmpeg, you're not stuck at 720p like basic converters. For audio, up to 320 kbps (or lossless FLAC/WAV).",
  },
  {
    q: "Why is there a temporary 'vault' / drive?",
    a: "Processing a 4K video takes a few seconds or minutes. Instead of freezing your browser, our server does the heavy lifting, saves the result in our temporary vault and gives you a direct download link. Files stay available for 6 hours and are then deleted automatically.",
  },
  {
    q: "Can I choose the file name?",
    a: "Yes! Before converting, edit the 'File name' field. The right extension (.mp4, .mp3…) is added automatically based on the chosen format.",
  },
  {
    q: "Am I allowed to download any video?",
    a: "No. Download only your own videos, openly licensed content (Creative Commons, public domain) or media you have permission from the author to use. Respect copyright and platform terms — responsibility lies with the user.",
  },
  {
    q: "Does it work with Shorts and youtu.be links?",
    a: "Yes, as well as mobile links (m.youtube.com) and YouTube Music. Playlists are not processed — we handle one video at a time to ensure top quality.",
  },
  {
    q: "Do you have access to my Google Drive or personal accounts?",
    a: "Never. The 'temporary drive/vault' is on OUR server — it's just where we hold the converted file for 6 hours. We never ask for login, password or permission to your Google Drive, OneDrive, Instagram or X. Plus, each conversion is tied to an anonymous cookie in your browser so other visitors cannot see or download your files.",
  },
  {
    q: "Does every X/Twitter and Instagram post work?",
    a: "Only public content: video posts on X and public reels/posts on Instagram. Private or protected profiles, stories and login-walled posts won't work (the platform blocks them, and we explain why).",
  },
  {
    q: "Can I turn an X/Twitter GIF into a WhatsApp sticker?",
    a: "Yes. Open 'Stickers & GIF', paste the tweet link and choose WEBP. We fetch the clip, let you pick the square fit and start second, resize to 512×512 and optimize under 500 KB — ready to import into WhatsApp's sticker maker.",
  },
];

export default function Home() {
  const { lang } = usePreferences();
  const en = lang === "en";
  const howItWorks = en ? HOW_IT_WORKS_EN : HOW_IT_WORKS_PT;
  const faq = en ? FAQ_EN : FAQ_PT;
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { href: "#como-funciona", label: en ? "How it works" : "Como funciona" },
    { href: "#formatos", label: en ? "Formats" : "Formatos" },
    { href: "#seguranca", label: en ? "Security" : "Segurança" },
    { href: "#faq", label: "FAQ" },
  ];

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <ScrollProgress />

      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(60%_55%_at_50%_0%,rgba(249,115,22,0.14),rgba(168,85,247,0.08)_45%,transparent_75%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-grid opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />

      <header className="sticky top-0 z-40 max-w-[100vw]">
        <div className="mx-auto w-full max-w-6xl px-2 pb-2 pt-2 sm:px-6 sm:pt-3">
          <div className="flex w-full min-w-0 flex-nowrap items-center justify-between gap-1 max-[340px]:gap-0.5 md:justify-center md:gap-2">
            <div className="nav-pill flex h-10 w-[4.5rem] shrink-0 items-center justify-between px-1 md:h-9 md:w-auto md:justify-start md:gap-2 md:px-2">
              <a href="#" aria-label="VioraStudio" className="flex h-8 w-8 shrink-0 items-center justify-center md:h-auto md:w-auto">
                <VioraLogo className="h-[1.15rem] w-auto shrink-0 md:h-5" />
                <span className="hidden font-display text-sm font-bold tracking-tight text-zinc-100 md:ml-2 md:inline">
                  Viora<span className="text-gradient">Studio</span>
                </span>
              </a>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label={menuOpen ? (en ? "Close menu" : "Fechar menu") : (en ? "Open menu" : "Abrir menu")}
                aria-expanded={menuOpen}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-100 transition-colors duration-200 hover:bg-white/10 md:hidden"
              >
                {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>

            <nav className="nav-pill hidden h-9 items-center overflow-hidden px-2 text-[13px] text-zinc-300 md:flex">
              {navLinks.map((link, i) => (
                <span key={link.href} className="flex h-full items-center px-0.5">
                  {i > 0 && <span className="mr-1 h-3.5 w-px shrink-0 bg-white/10" aria-hidden="true" />}
                  <a
                    href={link.href}
                    className="menu-link flex h-7 items-center justify-center rounded-full px-3 text-center leading-none"
                  >
                    {link.label}
                  </a>
                </span>
              ))}
            </nav>

            <div className="nav-pill flex h-10 min-w-0 shrink-0 items-center px-0.5 md:h-9 md:px-1">
              <HeaderControls />
            </div>

            <a href="#converter" className="header-cta btn-gradient flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-full pl-2.5 pr-1 text-[12px] font-semibold sm:text-[13px] md:h-9 md:gap-1.5 md:pl-3.5 md:pr-1.5">
              {en ? "Convert" : "Converter"}
              <span className="rounded-full bg-black/20 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide">
                {en ? "now" : "agora"}
              </span>
            </a>
          </div>

          {menuOpen && (
            <div className="nav-pill mx-auto mt-2 w-full max-w-[min(20rem,100%)] overflow-hidden p-1.5 md:hidden">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="menu-link block min-h-11 rounded-full px-3.5 py-3 text-center text-sm"
                >
                  {link.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3.5 sm:px-6">
        <section className="pb-6 pt-7 text-center sm:pt-14">
          <Reveal>
            <div className="pill-prismatic mx-auto mb-4 flex w-fit items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-zinc-200 sm:px-4">
              <span className="flex items-center gap-1.5">
                <PlatformIcon platform="youtube" className="h-4 w-4 text-red-400" />
                <PlatformIcon platform="twitter" className="h-3.5 w-3.5 text-zinc-200" />
                <PlatformIcon platform="instagram" className="h-4 w-4 text-pink-400" />
              </span>
              YouTube · X · Instagram
            </div>
            <h1 className="mx-auto max-w-3xl font-display text-3xl font-bold leading-[1.12] tracking-tight text-zinc-50 sm:text-5xl">
              {en ? "Download videos and create stickers " : "Baixe vídeos e crie figurinhas "}
              <span className="font-editorial italic font-normal text-gradient">
                {en ? "your way" : "do seu jeito"}
              </span>
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-400 sm:mt-4 sm:text-base">
              {en
                ? "Pick what you want to do, paste the link and download. Video, audio or WhatsApp sticker — fast, no sign-up."
                : "Escolha o que quer fazer, cole o link e baixe. Vídeo, áudio ou figurinha para o WhatsApp — rápido, sem cadastro."}
            </p>
          </Reveal>
        </section>

        <section id="converter" className="scroll-mt-20 pb-12 sm:scroll-mt-24 sm:pb-14">
          <Reveal delay={80}>
            <ConverterHub />
          </Reveal>
        </section>

        <section id="como-funciona" className="scroll-mt-24 border-t border-white/5 py-10">
          <div className="grid gap-3 sm:grid-cols-3">
            {howItWorks.map(({ icon: Icon, title, text }, idx) => (
              <Reveal key={title} delay={idx * 90}>
                <div className="card-glass flex h-full gap-3 p-4 transition duration-300 hover:-translate-y-0.5 hover:border-white/20">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-400/10 text-orange-300">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="formatos" className="scroll-mt-24 border-t border-white/5 py-6">
          <Reveal>
            <details className="card-glass group mx-auto max-w-3xl px-5 py-4 transition hover:border-white/20 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-zinc-100">
                <span className="flex items-center gap-2">
                  <FileVideo2 className="h-4 w-4 text-orange-300" />
                  {en ? "Available formats and quality" : "Formatos e qualidade disponíveis"}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-300 group-open:rotate-180 group-open:text-orange-300" />
              </summary>
              <div className="animate-stage mt-5 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <FileVideo2 className="h-4 w-4 text-orange-300" />{" "}
                    {en ? "Video" : "Vídeo"}{" "}
                    <span className="font-normal text-zinc-500">360p → 8K</span>
                  </h3>
                  <ul className="space-y-2">
                    {VIDEO_FORMATS.map((f) => (
                      <li key={f.id} className="flex items-center gap-3 text-xs">
                        <span className="w-14 shrink-0 rounded-md bg-orange-400/10 px-2 py-0.5 text-center font-mono font-bold text-orange-300">.{f.id}</span>
                        <span className="text-zinc-400">{en ? f.descriptionEn : f.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <FileAudio2 className="h-4 w-4 text-orange-300" />{" "}
                    {en ? "Audio" : "Áudio"}{" "}
                    <span className="font-normal text-zinc-500">128–320 kbps + lossless</span>
                  </h3>
                  <ul className="space-y-2">
                    {AUDIO_FORMATS.map((f) => (
                      <li key={f.id} className="flex items-center gap-3 text-xs">
                        <span className="w-14 shrink-0 rounded-md bg-orange-400/10 px-2 py-0.5 text-center font-mono font-bold text-orange-300">.{f.id}</span>
                        <span className="text-zinc-400">{en ? f.descriptionEn : f.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 md:col-span-2">
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <Sticker className="h-4 w-4 text-orange-300" />{" "}
                    {en ? "Stickers & GIFs" : "Figurinhas e GIFs"}
                  </h3>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {STICKER_FORMATS.map((f) => (
                      <li key={f.id} className="flex items-center gap-3 text-xs">
                        <span className="w-14 shrink-0 rounded-md bg-orange-400/10 px-2 py-0.5 text-center font-mono font-bold text-orange-300">.{f.id}</span>
                        <span className="text-zinc-400">{en ? f.descriptionEn : f.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </details>
          </Reveal>
        </section>

        <section id="seguranca" className="scroll-mt-24 border-t border-white/5 py-6">
          <Reveal>
            <details className="card-glass group mx-auto max-w-3xl px-5 py-4 transition hover:border-white/20 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-zinc-100">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-300" />
                  {en ? "Security and privacy" : "Segurança e privacidade"}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-300 group-open:rotate-180 group-open:text-emerald-300" />
              </summary>
              <div className="animate-stage mt-4 space-y-4 text-sm text-zinc-400">
                {en ? (
                  <p>
                    The &quot;vault&quot; is <strong className="text-zinc-200">our own</strong> temporary storage on the
                    server. We never ask for login, password or permission to your Google Drive, OneDrive or any
                    account — nobody has access to your personal drive.
                  </p>
                ) : (
                  <p>
                    O &quot;cofre&quot; é um armazenamento temporário <strong className="text-zinc-200">nosso</strong>, no servidor.
                    Nunca pedimos login, senha ou permissão para seu Google Drive, OneDrive ou qualquer conta — ninguém tem acesso ao seu drive.
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                    <Cookie className="mb-2 h-4 w-4 text-emerald-300" />
                    <p className="font-medium text-zinc-200">
                      {en ? "Your conversions only" : "Conversões só suas"}
                    </p>
                    <p className="mt-1 text-zinc-400">
                      {en
                        ? "Anonymous per-browser cookie: only you can list, download and delete."
                        : "Cookie anônimo por navegador: só você lista, baixa e apaga."}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                    <Lock className="mb-2 h-4 w-4 text-emerald-300" />
                    <p className="font-medium text-zinc-200">
                      {en ? "Zero account access" : "Zero acesso a contas"}
                    </p>
                    <p className="mt-1 text-zinc-400">
                      {en
                        ? "No OAuth or passwords. Public links only, validated on the server."
                        : "Sem OAuth ou senha. Só links públicos, validados no servidor."}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                    <TimerReset className="mb-2 h-4 w-4 text-emerald-300" />
                    <p className="font-medium text-zinc-200">
                      {en ? "Deleted in 6 hours" : "Apagado em 6 horas"}
                    </p>
                    <p className="mt-1 text-zinc-400">
                      {en
                        ? "Expires automatically; you can delete earlier anytime. HTTPS and rate limits."
                        : "Expira sozinho; você pode apagar antes. HTTPS e limites de uso."}
                    </p>
                  </div>
                </div>
              </div>
            </details>
          </Reveal>
        </section>

        <section id="faq" className="scroll-mt-24 py-14 sm:py-20">
          <Reveal>
            <h2 className="mb-9 text-center font-display text-2xl font-bold text-zinc-50 sm:text-3xl">
              FAQs
            </h2>
          </Reveal>
          <div className="mx-auto max-w-2xl space-y-3">
            {faq.map(({ q, a }, idx) => (
              <Reveal key={q} delay={Math.min(idx * 45, 220)}>
                <details className="faq-item group [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-3.5">
                    <span className="text-[13px] font-medium leading-snug text-zinc-100 sm:text-sm">
                      {q}
                    </span>
                    <span className="faq-plus shrink-0 text-zinc-300">
                      <Plus className="h-4 w-4 transition-transform duration-200 group-open:rotate-45" />
                    </span>
                  </summary>
                  <p className="animate-stage px-5 pb-4 text-sm leading-relaxed text-zinc-400">
                    {a}
                  </p>
                </details>
              </Reveal>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/5 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 text-center sm:px-6">
          <div className="flex items-center gap-2">
            <VioraLogo className="h-6 w-auto" />
            <span className="font-display text-sm font-bold text-zinc-200">
              Viora<span className="text-gradient">Studio</span>
            </span>
          </div>
          <p className="flex max-w-2xl items-start gap-2 text-[11px] leading-relaxed text-zinc-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400/70" />
            {en
              ? "VioraStudio is a personal-use tool for your own or licensed content from YouTube, X (Twitter) and Instagram. We do not host videos: converted files stay in a temporary vault on our server and are deleted after 6 hours. We never access personal accounts or drives. Respect copyright and platform terms of service."
              : "O VioraStudio é uma ferramenta para uso pessoal de conteúdo próprio ou licenciado do YouTube, X (Twitter) e Instagram. Não hospedamos vídeos: os arquivos convertidos ficam em um cofre temporário no nosso servidor e são apagados após 6 horas. Nunca acessamos contas ou drives pessoais. Respeite os direitos autorais e os termos de serviço das plataformas."}
          </p>
          <div className="space-y-1 text-[11px] text-zinc-600">
            <p>{en ? "© VioraStudio · All rights reserved" : "© VioraStudio · Todos os direitos reservados"}</p>
            <p>{en ? "Developed by Aliana Moraes." : "Desenvolvido por Aliana Moraes."}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
