"use client";

import { RightIcon, SkipIcon, WrongIcon } from "../icons";
import { Modal } from "./Modal";

export function HowToPlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Jak grać" onClose={onClose}>
      <div className="space-y-4 text-[1.0625rem] leading-relaxed">
        <p>
          Codziennie o północy czekają trzy nowe zagadki, takie same dla wszystkich: film po kadrze, gra po zrzucie
          ekranu i piosenka po tekście. Wszystkie znajdziesz na stronie głównej, do której zawsze wrócisz przez logo.
        </p>
        <p>
          Masz 6 prób. Każda zła odpowiedź albo pominięcie odsłania kolejny kadr albo kolejną linijkę tekstu, a każda
          następna podpowiedź jest łatwiejsza. Do odsłoniętych kadrów wrócisz, klikając numery pod obrazem.
        </p>
        <ul className="space-y-2.5">
          <li className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-wrong/15 text-wrong">
              <WrongIcon size={18} />
            </span>
            Zła odpowiedź
          </li>
          <li className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-text/10 text-text-soft">
              <SkipIcon size={18} />
            </span>
            Pominięty kadr
          </li>
          <li className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-correct/15 text-correct">
              <RightIcon size={18} />
            </span>
            Trafiony tytuł
          </li>
        </ul>
        <p>
          Wpisuj śmiało bez polskich znaków i z literówkami, wyszukiwarka znajdzie tytuł polski, oryginalny, a przy
          piosenkach także wykonawcę. Wybierz tytuł z listy i zatwierdź.
        </p>
        <p>
          Utknąłeś? Przycisk podpowiedzi nad sceną odsłania po obejrzeniu reklamy kolejno na przykład studio, rok i
          reżyserię. Podpowiedzi nie zabierają prób, ale ich liczba pojawi się w wyniku.
        </p>
        <p className="text-text-soft">
          Po grze zobaczysz, jak poszło innym graczom, i skopiujesz wynik, żeby wysłać go znajomym bez zdradzania
          tytułu.
        </p>
        <p className="text-xs text-text-soft">
          Część danych o filmach i kadrów pochodzi z TMDB. Ten produkt korzysta z API TMDB, ale nie jest wspierany ani
          certyfikowany przez TMDB.
        </p>
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="mt-2 h-12 w-full rounded-full bg-accent font-display text-xl font-bold text-accent-ink transition-[filter] hover:brightness-110"
        >
          Zaczynam
        </button>
      </div>
    </Modal>
  );
}
