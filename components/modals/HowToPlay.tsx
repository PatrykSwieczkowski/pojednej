"use client";

import { RightIcon, SkipIcon, WrongIcon } from "../icons";
import { Modal } from "./Modal";

export function HowToPlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Jak grać" onClose={onClose}>
      <div className="space-y-4 text-[1.0625rem] leading-relaxed">
        <p>
          Codziennie o północy wyświetlamy nowy seans: jeden film i jedną grę, takie same dla wszystkich. Zgadnij tytuł
          po jednym kadrze.
        </p>
        <p>
          Masz 6 prób. Każda zła odpowiedź albo pominięcie odsłania kolejny kadr, a każdy następny jest łatwiejszy. Do
          odsłoniętych kadrów wrócisz, klikając numery pod obrazem.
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
          Wpisuj śmiało bez polskich znaków i z literówkami, wyszukiwarka znajdzie tytuł polski i oryginalny. Wybierz go
          z listy i zatwierdź.
        </p>
        <p className="text-text-soft">Po seansie skopiujesz wynik i wyślesz go znajomym bez zdradzania tytułu.</p>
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
