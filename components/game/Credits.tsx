"use client";

import { useLayoutEffect, useRef } from "react";
import { typewriter } from "@/lib/fonts";
import { MAX_ATTEMPTS } from "@/lib/game";
import { tr, useLocale } from "@/lib/i18n";

const HEADING = { cast: "Obsada", plot: "Fabuła" } as const;
const CAPTION = { cast: "Napisy końcowe, odsłonięte role", plot: "Wskazówki o fabule, odsłonięte" } as const;
const ROLE = " jako ";
const MIN_FIT = 0.55;
const FIT_STEP = 0.05;
const FIT_RETRIES = [80, 400, 1300];

function CastLine({ text }: { text: string }) {
  const split = text.indexOf(ROLE);
  if (split < 1) return <span className="credits-actor is-solo">{text}</span>;
  return (
    <>
      <span className="credits-role">{text.slice(split + ROLE.length)}</span>
      <span className="sr-only"> {text.includes(" jako ") ? "played by" : "grana przez"} </span>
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

export function Credits({
  kind,
  lines,
  revealed,
  total = MAX_ATTEMPTS,
}: {
  kind: "cast" | "plot";
  lines: string[];
  revealed: number;
  total?: number;
}) {
  const locale = useLocale();
  const shown = Math.min(revealed, lines.length);
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    let active = true;
    const timers: number[] = [];
    const fit = () => {
      if (!active) return;
      const view = node.closest(".cinema-view");
      const hidden = view ? view.getBoundingClientRect().top - node.getBoundingClientRect().top : 0;
      node.style.setProperty("--hidden-top", `${Math.max(0, Math.round(hidden))}px`);
      node.style.setProperty("--fit", String(MIN_FIT));
      const smallest = node.scrollHeight;
      node.style.setProperty("--fit", "1");
      const full = node.scrollHeight;
      let scale = 1;
      if (full > node.clientHeight + 1 && smallest < full) {
        while (node.scrollHeight > node.clientHeight + 1 && scale > MIN_FIT) {
          scale = Math.round((scale - FIT_STEP) * 100) / 100;
          node.style.setProperty("--fit", String(scale));
        }
      }
      if (node.scrollHeight > node.clientHeight) node.scrollTop = node.scrollHeight;
    };
    fit();
    for (const delay of FIT_RETRIES) timers.push(window.setTimeout(fit, delay));
    void document.fonts?.ready.then(fit);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(node);
    return () => {
      active = false;
      timers.forEach((timer) => window.clearTimeout(timer));
      observer?.disconnect();
    };
  }, [shown, lines]);
  return (
    <figure
      ref={box}
      className={`credits is-${kind} ${kind === "plot" ? typewriter.className : ""}`}
      data-count={shown}
      data-total={total}
    >
      <figcaption className="credits-heading">
        {tr(HEADING[kind], locale)}
        <span className="sr-only">
          . {tr(CAPTION[kind], locale)}: {shown} {locale === "en" ? "of" : "z"} {total}
        </span>
      </figcaption>
      <ol>
        {Array.from({ length: total }, (_, index) => {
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
                <span className="sr-only">{locale === "en" ? "still covered" : "jeszcze zakryte"}</span>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
