import { MAX_ATTEMPTS } from "@/lib/game";

export function LyricsSheet({ lines, revealed }: { lines: string[]; revealed: number }) {
  const shown = Math.min(revealed, lines.length);
  return (
    <figure className="lyrics-sheet">
      <figcaption className="sr-only">
        Tekst piosenki, odsłonięte linijki: {shown} z {MAX_ATTEMPTS}
      </figcaption>
      <ol>
        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
          const line = index < shown ? lines[index] : undefined;
          return (
            <li key={index} className={line ? "animate-row" : undefined}>
              {line ?? <span className="sr-only">linijka jeszcze zakryta</span>}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
