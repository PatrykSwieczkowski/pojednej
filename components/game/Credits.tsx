"use client";

import { Special_Elite } from "next/font/google";
import { useEffect, useRef } from "react";
import { MAX_ATTEMPTS } from "@/lib/game";

const typewriter = Special_Elite({ subsets: ["latin", "latin-ext"], weight: "400", display: "swap" });

const HEADING = { cast: "Obsada", plot: "Fabuła" } as const;
const CAPTION = { cast: "Napisy końcowe, odsłonięte role", plot: "Wskazówki o fabule, odsłonięte" } as const;
const ROLE = " jako ";

function CastLine({ text }: { text: string }) {
  const split = text.indexOf(ROLE);
  if (split < 1) return <span className="credits-actor is-solo">{text}</span>;
  return (
    <>
      <span className="credits-role">{text.slice(split + ROLE.length)}</span>
      <span className="sr-only"> grana przez </span>
      <span className="credits-actor">{text.slice(0, split)}</span>
    </>
  );
}

function PlotLine({ text }: { text: string }) {
  const split = text.indexOf(": ");
  if (split < 1 || split > 24) return <>{text}</>;
  return (
    <>
      <b>{text.slice(0, split)}:</b> {text.slice(split + 2)}
    </>
  );
}

export function Credits({ kind, lines, revealed }: { kind: "cast" | "plot"; lines: string[]; revealed: number }) {
  const shown = Math.min(revealed, lines.length);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = box.current;
    if (node && node.scrollHeight > node.clientHeight) node.scrollTop = node.scrollHeight;
  }, [shown]);
  return (
    <figure
      ref={box}
      className={`credits is-${kind} ${kind === "plot" ? typewriter.className : ""}`}
      data-count={shown}
    >
      <figcaption className="credits-heading">
        {HEADING[kind]}
        <span className="sr-only">
          . {CAPTION[kind]}: {shown} z {MAX_ATTEMPTS}
        </span>
      </figcaption>
      <ol>
        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
          const line = index < shown ? lines[index] : undefined;
          return (
            <li key={index} className={line ? `credits-line${index === shown - 1 ? " is-new" : ""}` : "is-hidden"}>
              {line ? (
                kind === "plot" ? (
                  <PlotLine text={line} />
                ) : (
                  <CastLine text={line} />
                )
              ) : (
                <span className="sr-only">jeszcze zakryte</span>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
