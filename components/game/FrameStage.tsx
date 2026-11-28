"use client";

import Image from "next/image";

export type Frame = { url: string; svg: boolean };

export function FrameStage({
  frame,
  index,
  alt,
  next,
}: {
  frame: Frame | undefined;
  index: number;
  alt: string;
  next?: Frame;
}) {
  return (
    <figure className="relative -mx-4 sm:mx-0">
      <div className="relative aspect-video overflow-hidden bg-black shadow-(--shadow) sm:rounded-[10px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-10 -bottom-16 h-32 bg-[radial-gradient(closest-side,var(--screen-glow),transparent)]"
        />
        {frame ? (
          <Image
            key={frame.url}
            src={frame.url}
            alt={`${alt}, kadr ${index + 1} z 6`}
            fill
            sizes="(min-width: 1024px) 720px, 100vw"
            unoptimized={frame.svg}
            loading="eager"
            fetchPriority="high"
            className="animate-projector object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center text-text-soft" role="status">
            Wczytuję kadr
          </div>
        )}
      </div>
      {next && (
        <Image
          src={next.url}
          alt=""
          aria-hidden="true"
          width={16}
          height={9}
          sizes="(min-width: 1024px) 720px, 100vw"
          unoptimized={next.svg}
          loading="eager"
          className="pointer-events-none absolute size-px opacity-0"
        />
      )}
    </figure>
  );
}
