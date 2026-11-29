"use client";

import { MODES } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { Modal } from "./Modal";

const FRAMES = [
  "bg-accent text-accent-ink",
  "bg-accent/55 text-accent-ink",
  "bg-accent/25 text-text",
  "border-2 border-dashed border-line text-text-soft",
  "border-2 border-dashed border-line text-text-soft",
  "border-2 border-dashed border-line text-text-soft",
];

const RESULT = ["bg-wrong", "bg-wrong", "bg-text-soft/50", "bg-correct", "bg-line", "bg-line"];

const STEPS = [
  ["Wpisz tytuł", "Wystarczy fragment, literówki i brak polskich znaków nie przeszkadzają."],
  ["Pudło odsłania więcej", ""],
  ["Pochwal się wynikiem", "Bez zdradzania tytułu:"],
] as const;

export function HowToPlay({ open, onClose, mode }: { open: boolean; onClose: () => void; mode?: Mode }) {
  return (
    <Modal open={open} title="Jak grać" onClose={onClose}>
      <div data-mode={mode ?? "movies"} className="space-y-4 [@media(max-height:720px)]:space-y-3">
        <p className="text-text-soft [@media(max-height:720px)]:hidden">
          Codziennie o północy nowa zagadka w każdym trybie, ta sama dla wszystkich.
        </p>
        <ol aria-label="Sześć kadrów, od najtrudniejszego" className="grid grid-cols-6 gap-1.5">
          {FRAMES.map((style, index) => (
            <li
              key={index}
              className={`tabular grid aspect-[4/3] place-items-center [@media(max-height:720px)]:aspect-[2/1] rounded-md font-display text-lg font-bold ${style}`}
            >
              {index + 1}
            </li>
          ))}
        </ol>
        <ol className="space-y-3">
          {STEPS.map(([title, body], index) => (
            <li key={title} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
              <span
                aria-hidden="true"
                className="tabular row-span-2 grid size-7 place-items-center rounded-full border-2 border-accent font-display text-base font-bold text-accent"
              >
                {index + 1}
              </span>
              <p className="font-display text-xl leading-tight font-bold">{title}</p>
              <p className="text-[0.9375rem] leading-snug text-text-soft">
                {index === 1
                  ? `Pomyłka albo pominięcie pokazuje ${mode && MODES[mode].view === "lines" ? "kolejną, łatwiejszą wskazówkę" : "kolejny, łatwiejszy kadr"}. Masz 6 prób.`
                  : body}
                {index === 2 && (
                  <span aria-hidden="true" className="ml-2 inline-flex translate-y-0.5 gap-1">
                    {RESULT.map((style, square) => (
                      <span key={square} className={`size-3.5 rounded-[3px] ${style}`} />
                    ))}
                  </span>
                )}
              </p>
            </li>
          ))}
        </ol>
        <p className="rounded-xl border border-dashed border-line px-3.5 py-2.5 text-[0.9375rem] leading-snug">
          Utknąłeś? Nad polem odpowiedzi odblokujesz podpowiedź, na przykład studio albo rok. Nie zabiera próby.
        </p>
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="h-12 w-full rounded-full bg-accent font-display text-xl font-bold text-accent-ink transition-[filter] hover:brightness-110"
        >
          Zaczynam
        </button>
        <p className="text-center text-[0.6875rem] leading-snug text-text-soft">
          Dane i kadry filmów: TMDB. Ten produkt korzysta z API TMDB, ale nie jest wspierany ani certyfikowany przez
          TMDB. Część zrzutów z gier:{" "}
          <a href="https://rawg.io" target="_blank" rel="noopener" className="underline underline-offset-2">
            RAWG
          </a>
          .
        </p>
      </div>
    </Modal>
  );
}
