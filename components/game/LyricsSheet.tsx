import { MAX_ATTEMPTS } from "@/lib/game";
import { useLocale } from "@/lib/i18n";

export function LyricsSheet({ lines, revealed }: { lines: string[]; revealed: number }) {
  const locale = useLocale();
  const shown = Math.min(revealed, lines.length);
  return (
    <figure className="lyrics-sheet">
      <figcaption className="sr-only">
        {locale === "en" ? "Song lyrics, revealed lines:" : "Tekst piosenki, odsłonięte linijki:"} {shown}{" "}
        {locale === "en" ? "of" : "z"} {MAX_ATTEMPTS}
      </figcaption>
      <ol>
        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
          const line = index < shown ? lines[index] : undefined;
          return (
            <li key={index} className={line ? "animate-row" : undefined}>
              {line ?? (
                <span className="sr-only">{locale === "en" ? "line still covered" : "linijka jeszcze zakryta"}</span>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
