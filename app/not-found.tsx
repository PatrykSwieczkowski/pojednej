import Link from "next/link";

export default function NotFound() {
  return (
    <main data-mode="movies" className="mx-auto grid min-h-dvh max-w-xl place-content-center gap-4 px-4 py-16">
      <p className="font-display text-[7rem] leading-none font-black text-accent">404</p>
      <h1 className="font-display text-5xl leading-none font-black">Nie ma takiego seansu</h1>
      <p className="text-text-soft">
        Ten adres nie prowadzi do żadnej zagadki. Sprawdź link albo wróć do dzisiejszych zagadek.
      </p>
      <p>
        <Link
          href="/"
          className="inline-flex h-12 items-center rounded-full bg-accent px-6 font-display text-xl font-bold text-accent-ink no-underline"
        >
          Dzisiejsze zagadki
        </Link>
      </p>
    </main>
  );
}
