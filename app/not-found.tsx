"use client";

import Link from "next/link";
import { tr, useLocale } from "@/lib/i18n";

export default function NotFound() {
  const locale = useLocale();
  const title = locale === "en" ? "No such screening" : "Nie ma takiego seansu";
  return (
    <main data-mode="movies" className="mx-auto grid min-h-dvh max-w-xl place-content-center gap-4 px-4 py-16">
      <p className="font-display text-[7rem] leading-none font-black text-accent">404</p>
      <h1 className="font-display text-5xl leading-none font-black">{title}</h1>
      <p className="text-text-soft">
        {locale === "en"
          ? "This address does not lead to a puzzle. Check the link or return to today's puzzles."
          : "Ten adres nie prowadzi do żadnej zagadki. Sprawdź link albo wróć do dzisiejszych zagadek."}
      </p>
      <p>
        <Link
          href="/"
          className="inline-flex h-12 items-center rounded-full bg-accent px-6 font-display text-xl font-bold text-accent-ink no-underline"
        >
          {tr("Dzisiejsze zagadki", locale)}
        </Link>
      </p>
    </main>
  );
}
