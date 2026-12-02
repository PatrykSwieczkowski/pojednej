"use client";

import Image from "next/image";
import { useLocale } from "@/lib/i18n";

export type Frame = { url: string; svg: boolean };

export function FrameStage({ frame, index, alt }: { frame: Frame | undefined; index: number; alt: string }) {
  const locale = useLocale();
  return (
    <figure className="absolute inset-0 m-0">
      {frame ? (
        <Image
          key={frame.url}
          src={frame.url}
          alt={locale === "en" ? `${alt}, still ${index + 1} of 6` : `${alt}, kadr ${index + 1} z 6`}
          fill
          sizes="(min-width: 1024px) 1080px, 100vw"
          unoptimized={frame.svg}
          loading="eager"
          fetchPriority="high"
          draggable={false}
          className="animate-projector object-cover"
        />
      ) : (
        <div className="grid h-full place-items-center text-[#d7b8b0]" role="status">
          {locale === "en" ? "Loading still" : "Wczytuję kadr"}
        </div>
      )}
    </figure>
  );
}
