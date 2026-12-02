"use client";

import { MAX_ATTEMPTS } from "@/lib/game";
import { lineCount, startLines } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { Modal } from "./Modal";
import { tr, useLocale } from "@/lib/i18n";

export type HelpTopic = Mode | "duel" | "detective" | "grid";

type Picture = "frames" | "lines" | "duel" | "clues";

type Guide = {
  lead: string;
  picture: Picture;
  pictureLabel: string;
  steps: [string, string][];
  tip?: string;
  share: boolean;
};

const FRAMES = [
  "bg-accent text-accent-ink",
  "bg-accent/55 text-accent-ink",
  "bg-accent/25 text-text",
  "border-2 border-dashed border-line text-text-soft",
  "border-2 border-dashed border-line text-text-soft",
  "border-2 border-dashed border-line text-text-soft",
];

const RESULT = ["bg-wrong", "bg-wrong", "bg-text-soft/50", "bg-correct", "bg-line", "bg-line"];

const TYPE = ["Wpisz tytuł", "Wystarczy fragment, literówki i brak polskich znaków nie przeszkadzają."] as [
  string,
  string,
];
const SHARE = ["Pochwal się wynikiem", "Bez zdradzania tytułu:"] as [string, string];

function plotStart() {
  return startLines("plot") > 1
    ? "Na starcie widać gatunek i pierwszy fragment fabuły."
    : "Na starcie widać pierwszą wskazówkę.";
}

function guide(topic: HelpTopic | undefined): Guide {
  switch (topic) {
    case "games":
      return {
        lead: "Zgadnij grę po zrzucie ekranu. Codziennie o północy nowa zagadka, ta sama dla wszystkich.",
        picture: "frames",
        pictureLabel: "Sześć zrzutów, od najtrudniejszego",
        steps: [
          TYPE,
          [
            "Pudło odsłania więcej",
            `Pomyłka albo pominięcie pokazuje kolejny, łatwiejszy zrzut. Pierwszy bywa mocno przybliżony. Masz ${MAX_ATTEMPTS} prób.`,
          ],
          SHARE,
        ],
        tip: "Utknąłeś? Nad polem odpowiedzi odblokujesz podpowiedź: studio, rok wydania albo gatunek. Nie zabiera próby.",
        share: true,
      };
    case "cast":
      return {
        lead: "Zgadnij film po obsadzie, jak z napisów końcowych. Codziennie o północy nowa zagadka.",
        picture: "lines",
        pictureLabel: `${lineCount("cast")} aktorów, od epizodów do gwiazdy`,
        steps: [
          TYPE,
          [
            "Każde pudło to kolejny aktor",
            `Na starcie widać ${startLines("cast")} aktorów z drugiego planu. Pomyłka albo pominięcie odsłania następnego, aż do gwiazdy filmu. Masz ${MAX_ATTEMPTS} prób.`,
          ],
          SHARE,
        ],
        tip: "Utknąłeś? Nad polem odpowiedzi odblokujesz podpowiedź: studio, rok premiery albo reżysera. Nie zabiera próby.",
        share: true,
      };
    case "plot":
      return {
        lead: "Zgadnij film po fabule, od ogółu do szczegółu. Codziennie o północy nowa zagadka.",
        picture: "lines",
        pictureLabel: `${lineCount("plot")} wskazówek o fabule`,
        steps: [
          TYPE,
          [
            "Każde pudło to więcej fabuły",
            `${plotStart()} Każde pudło dopisuje kolejny fragment. Imiona i nazwy są zakryte. Masz ${MAX_ATTEMPTS} prób.`,
          ],
          SHARE,
        ],
        tip: "Utknąłeś? Nad polem odpowiedzi odblokujesz podpowiedź: studio, rok premiery albo reżysera. Nie zabiera próby.",
        share: true,
      };
    case "music":
      return {
        lead: "Zgadnij piosenkę po tekście. Codziennie o północy nowa zagadka, ta sama dla wszystkich.",
        picture: "lines",
        pictureLabel: `${lineCount("music")} linijek tekstu, od najtrudniejszej`,
        steps: [
          ["Wpisz tytuł piosenki", "Wystarczy fragment, literówki i brak polskich znaków nie przeszkadzają."],
          [
            "Pudło odsłania więcej",
            `Pomyłka albo pominięcie pokazuje kolejną, łatwiejszą linijkę. Masz ${MAX_ATTEMPTS} prób.`,
          ],
          SHARE,
        ],
        tip: "Utknąłeś? Nad polem odpowiedzi odblokujesz podpowiedź: rok wydania, gatunek albo wykonawcę. Nie zabiera próby.",
        share: true,
      };
    case "grid":
      return {
        lead: "Codzienna siatka 3 na 3. Każda kratka łączy osobę z wiersza z cechą z kolumny.",
        picture: "duel",
        pictureLabel: "Kratka łączy wiersz i kolumnę",
        steps: [
          ["Wybierz kratkę", "Na przykład wiersz „Aktor: Hugh Jackman” i kolumna „Dekada: lata 2010.”."],
          [
            "Wpisz pasujący film",
            "Film musi pasować do obu kategorii. Każdego filmu użyjesz raz. Masz 9 prób na całą planszę.",
          ],
          [
            "Celuj w rzadkie filmy",
            "Po grze zobaczysz, ilu graczy wybrało to samo. Mniej znany wybór to większa satysfakcja.",
          ],
        ],
        share: false,
      };
    case "detective":
      return {
        lead: "Zgadnij film dnia po poszlakach. Każda próba to dowolny film, a akta pokażą, w czym zgadza się z szukanym.",
        picture: "clues",
        pictureLabel: "Sześć poszlak: rok, gatunek, kraj, reżyseria, obsada, zarobki",
        steps: [
          ["Wpisz podejrzany film", "Dowolny film z bazy. Wystarczy fragment tytułu."],
          [
            "Czytaj poszlaki",
            "Zielone zgadza się, żółte jest blisko albo pasuje częściowo, ciemne to pudło. Strzałka mówi, czy szukany film jest nowszy albo zarobił więcej. Masz 8 prób.",
          ],
          SHARE,
        ],
        share: true,
      };
    case "duel":
      return {
        lead: "Który film jest starszy albo więcej zarobił? Gra bez limitu, tyle rund, ile dasz radę.",
        picture: "duel",
        pictureLabel: "Dwa plakaty do wyboru",
        steps: [
          ["Wybierz plakat", "Kliknij film, który pasuje do pytania nad plakatami."],
          ["Trafienie to punkt", "Za każdą dobrą odpowiedź dostajesz punkt i nową parę. Pierwsza pomyłka kończy grę."],
          [
            "Wpisz się do rankingu",
            "Wynik z top 10 możesz podpisać nickiem. Filmy aktorskie i animowane mają osobne rankingi i rekordy.",
          ],
        ],
        share: false,
      };
    default:
      return {
        lead: "Zgadnij film po kadrze. Codziennie o północy nowa zagadka w każdym trybie, ta sama dla wszystkich.",
        picture: "frames",
        pictureLabel: "Sześć kadrów, od najtrudniejszego",
        steps: [
          TYPE,
          [
            "Pudło odsłania więcej",
            `Pomyłka albo pominięcie pokazuje kolejny, łatwiejszy kadr. Masz ${MAX_ATTEMPTS} prób.`,
          ],
          SHARE,
        ],
        tip: "Utknąłeś? Nad polem odpowiedzi odblokujesz podpowiedź: studio, rok premiery albo reżysera. Nie zabiera próby.",
        share: true,
      };
  }
}

function Frames({ label }: { label: string }) {
  return (
    <ol aria-label={label} className="grid grid-cols-6 gap-1.5">
      {FRAMES.map((style, index) => (
        <li
          key={index}
          className={`tabular grid aspect-[4/3] place-items-center [@media(max-height:720px)]:aspect-[2/1] rounded-md font-display text-lg font-bold ${style}`}
        >
          {index + 1}
        </li>
      ))}
    </ol>
  );
}

function Lines({ label, total, start }: { label: string; total: number; start: number }) {
  return (
    <ol aria-label={label} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
      {Array.from({ length: total }, (_, index) => {
        const open = index < start;
        const next = index === start;
        return (
          <li
            key={index}
            className={`grid aspect-[4/3] content-center gap-1 rounded-md px-1.5 [@media(max-height:720px)]:aspect-[2/1] ${open ? "bg-accent" : next ? "bg-accent/45" : "border-2 border-dashed border-line"}`}
          >
            {[90, 65, 80].map((width) => (
              <span
                key={width}
                aria-hidden="true"
                className={`h-1 rounded-full ${open || next ? "bg-accent-ink/70" : "bg-line"}`}
                style={{ width: `${width}%` }}
              />
            ))}
          </li>
        );
      })}
    </ol>
  );
}

const CLUE_TILES = [
  ["Rok", "bg-correct text-white"],
  ["Gatunek", "bg-accent text-accent-ink"],
  ["Kraj", "bg-correct text-white"],
  ["Reżyseria", "border-2 border-dashed border-line text-text-soft"],
  ["Obsada", "bg-accent text-accent-ink"],
  ["Zarobki", "border-2 border-dashed border-line text-text-soft"],
] as const;

function Clues({ label }: { label: string }) {
  const locale = useLocale();
  return (
    <ol aria-label={label} className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
      {CLUE_TILES.map(([name, style]) => (
        <li
          key={name}
          className={`grid h-10 place-items-center rounded-md px-1 text-center text-xs font-bold [@media(max-height:720px)]:h-8 ${style}`}
        >
          {tr(name, locale)}
        </li>
      ))}
    </ol>
  );
}

function Duel({ label }: { label: string }) {
  return (
    <div role="img" aria-label={label} className="grid grid-cols-2 gap-3">
      {["accent", "line"].map((tone) => (
        <span
          key={tone}
          className={`grid aspect-[5/2] place-items-center rounded-lg border-2 font-display text-3xl [@media(max-height:720px)]:aspect-[4/1] font-bold ${tone === "accent" ? "border-accent bg-accent/15 text-accent" : "border-line text-text-soft"}`}
        >
          ?
        </span>
      ))}
    </div>
  );
}

export function HowToPlay({ open, onClose, mode }: { open: boolean; onClose: () => void; mode?: HelpTopic }) {
  const locale = useLocale();
  const content = guide(mode);
  const lines =
    content.picture === "lines" && mode && mode !== "duel" && mode !== "detective" && mode !== "grid" ? mode : null;
  return (
    <Modal open={open} title={tr("Jak grać", locale)} onClose={onClose}>
      <div
        data-mode={mode === "duel" ? "movies" : (mode ?? "movies")}
        className="space-y-4 [@media(max-height:720px)]:space-y-3"
      >
        <p className="text-text-soft [@media(max-height:720px)]:text-sm">{tr(content.lead, locale)}</p>
        {content.picture === "frames" && <Frames label={tr(content.pictureLabel, locale)} />}
        {lines && <Lines label={tr(content.pictureLabel, locale)} total={lineCount(lines)} start={startLines(lines)} />}
        {content.picture === "duel" && <Duel label={tr(content.pictureLabel, locale)} />}
        {content.picture === "clues" && <Clues label={tr(content.pictureLabel, locale)} />}
        <ol className="space-y-3">
          {content.steps.map(([title, body], index) => (
            <li key={title} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
              <span
                aria-hidden="true"
                className="tabular row-span-2 grid size-7 place-items-center rounded-full border-2 border-accent font-display text-base font-bold text-accent"
              >
                {index + 1}
              </span>
              <p className="font-display text-xl leading-tight font-bold">{tr(title, locale)}</p>
              <p className="text-[0.9375rem] leading-snug text-text-soft">
                {tr(body, locale)}
                {content.share && index === content.steps.length - 1 && (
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
        {content.tip && (
          <p className="rounded-xl border border-dashed border-line px-3.5 py-2.5 text-[0.9375rem] leading-snug">
            {tr(content.tip, locale)}
          </p>
        )}
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="h-12 w-full rounded-full bg-accent font-display text-xl font-bold text-accent-ink transition-[filter] hover:brightness-110"
        >
          {tr("Zaczynam", locale)}
        </button>
        <p className="text-center text-[0.6875rem] leading-snug text-text-soft">
          {tr(
            "Dane i kadry filmów: TMDB. Ten produkt korzysta z API TMDB, ale nie jest wspierany ani certyfikowany przez TMDB. Część zrzutów z gier: ",
            locale,
          )}
          <a href="https://rawg.io" target="_blank" rel="noopener" className="underline underline-offset-2">
            RAWG
          </a>
          .
        </p>
      </div>
    </Modal>
  );
}
