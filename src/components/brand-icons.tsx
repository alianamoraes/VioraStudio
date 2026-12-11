import { useId } from "react";
import type { Platform } from "@/lib/formats";

export function VioraLogo({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const gradLeft = `vl-left-${uid}`;
  const gradInner = `vl-inner-${uid}`;
  const gradRight = `vl-right-${uid}`;
  const maskLeft = `vl-mask-l-${uid}`;
  const clipInner = `vl-clip-in-${uid}`;

  return (
    <svg viewBox="0 0 120 88" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradLeft} x1="14" y1="16" x2="62" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff7b00" />
          <stop offset="55%" stopColor="#ff7e5f" />
          <stop offset="100%" stopColor="#d972b5" />
        </linearGradient>

        <linearGradient id={gradInner} x1="56" y1="24" x2="72" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8b44e8" />
          <stop offset="58%" stopColor="#f0758a" />
          <stop offset="100%" stopColor="#ff8a2b" />
        </linearGradient>

        <linearGradient id={gradRight} x1="42" y1="14" x2="104" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff9248" />
          <stop offset="45%" stopColor="#dc75b5" />
          <stop offset="100%" stopColor="#7c3AED" />
        </linearGradient>

        <mask id={maskLeft} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="88">
          <rect width="120" height="88" fill="white" />
          <rect
            x="49"
            y="17"
            width="54"
            height="54"
            rx="14"
            transform="rotate(45 76 44)"
            stroke="black"
            strokeWidth="19"
            fill="none"
          />
        </mask>

        <clipPath id={clipInner}>
          <rect
            x="55.5"
            y="23.5"
            width="41"
            height="41"
            rx="8"
            transform="rotate(45 76 44)"
          />
        </clipPath>
      </defs>

      <g mask={`url(#${maskLeft})`}>
        <rect
          x="17"
          y="17"
          width="54"
          height="54"
          rx="14"
          transform="rotate(45 44 44)"
          stroke={`url(#${gradLeft})`}
          strokeWidth="12.5"
        />
        <g clipPath={`url(#${clipInner})`}>
          <rect
            x="17"
            y="17"
            width="54"
            height="54"
            rx="14"
            transform="rotate(45 44 44)"
            stroke={`url(#${gradInner})`}
            strokeWidth="12.5"
          />
        </g>
      </g>

      <rect
        x="49"
        y="17"
        width="54"
        height="54"
        rx="14"
        transform="rotate(45 76 44)"
        stroke={`url(#${gradRight})`}
        strokeWidth="12.5"
      />
    </svg>
  );
}

export function YouTubeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81zM9.55 15.57V8.43L15.82 12l-6.27 3.57z" />
    </svg>
  );
}

export function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644z" />
    </svg>
  );
}

export function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

export function PlatformIcon({
  platform,
  className,
}: {
  platform: Platform;
  className?: string;
}) {
  if (platform === "youtube") return <YouTubeIcon className={className} />;
  if (platform === "twitter") return <XIcon className={className} />;
  return <InstagramIcon className={className} />;
}

export function platformColor(platform: Platform): string {
  if (platform === "youtube") return "text-red-400";
  if (platform === "twitter") return "text-zinc-200";
  return "text-pink-400";
}
