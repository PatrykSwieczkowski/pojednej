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
    <figure className="absolute inset-0 m-0">
      {frame ? (
        <Image
          key={frame.url}
          src={frame.url}
          alt={`${alt}, kadr ${index + 1} z 6`}
          fill
          sizes="(min-width: 1024px) 1080px, 100vw"
          unoptimized={frame.svg}
          loading="eager"
          fetchPriority="high"
          className="animate-projector object-cover"
        />
      ) : (
        <div className="grid h-full place-items-center text-[#d7b8b0]" role="status">
          Wczytuję kadr
        </div>
      )}
      {next && (
        <Image
          src={next.url}
          alt=""
          aria-hidden="true"
          width={16}
          height={9}
          sizes="(min-width: 1024px) 1080px, 100vw"
          unoptimized={next.svg}
          loading="eager"
          className="pointer-events-none absolute size-px opacity-0"
        />
      )}
    </figure>
  );
}
