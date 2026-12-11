"use client";

import { useState } from "react";
import type { Platform } from "@/lib/formats";
import { PlatformIcon, platformColor } from "@/components/brand-icons";

export function PlatformThumb({
  src,
  alt,
  platform,
  className,
}: {
  src: string | null;
  alt: string;
  platform: Platform;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center border border-white/10 bg-zinc-900 ${className ?? ""}`}
      >
        <PlatformIcon platform={platform} className={`h-6 w-6 opacity-70 ${platformColor(platform)}`} />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`border border-white/10 object-cover ${className ?? ""}`}
    />
  );
}