"use client";

import { useEffect, useRef } from "react";
import { MAX_ATTEMPTS } from "@/lib/game";

const HEADING = { cast: "W rolach głównych", plot: "Fabuła" } as const;
const CAPTION = { cast: "Obsada filmu, odsłonięte nazwiska", plot: "Wskazówki o fabule, odsłonięte" } as const;

function PlotLine({ text }: { text: string }) {
  const split = text.indexOf(": ");
  if (split < 1 || split > 24) return <>{text}</>;
  return (
    <>
      <b>{text.slice(0, split)}</b> {text.slice(split + 2)}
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
    <figure ref={box} className={`credits is-${kind}`} data-count={shown}>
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
            <li key={index} className={line ? `animate-row${index === shown - 1 ? " is-new" : ""}` : "is-hidden"}>
              {line ? (
                kind === "plot" ? (
                  <PlotLine text={line} />
                ) : (
                  line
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
