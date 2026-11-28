import { FEATURES } from "@/lib/features";

export type Distribution = {
  counts: number[];
  total: number;
  mistake?: { title: string; percent: number } | null;
};

export function playersLabel(count: number) {
  const tens = count % 100;
  const ones = count % 10;
  if (count === 1) return "1 gracz";
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return `${count} gracze`;
  return `${count} graczy`;
}

function describe(index: number, percent: number) {
  return index === 6 ? `Nie trafili: ${percent}%` : `W ${index + 1}. próbie: ${percent}%`;
}

export function OthersChart({ distribution, mine }: { distribution: Distribution; mine: number }) {
  const { counts, total } = distribution;
  if (total === 0) return null;
  const percents = counts.map((count) => Math.round((count / total) * 100));
  const peak = Math.max(...percents, 1);

  return (
    <div className="mt-2.5 border-t border-line pt-2">
      <div className="flex items-baseline justify-between gap-3 text-xs text-text-soft">
        <p className="shrink-0">
          Jak poszło innym <span className="tabular">({playersLabel(total)})</span>
        </p>
        {FEATURES.topMistake && distribution.mistake && (
          <p className="min-w-0 truncate text-right">
            Najczęściej mylono z: <span className="font-bold text-text">{distribution.mistake.title}</span>{" "}
            <span className="tabular">({distribution.mistake.percent}%)</span>
          </p>
        )}
      </div>
      <ol aria-label="Rozkład wyników wszystkich graczy" className="mt-1.5 grid grid-cols-7 gap-1.5">
        {percents.map((percent, index) => {
          const own = index === mine;
          return (
            <li key={index} title={describe(index, percent)} className="min-w-0">
              <span aria-hidden="true" className="tabular block text-center text-[11px] leading-none font-bold">
                {percent}%
              </span>
              <span aria-hidden="true" className="mt-1 flex h-5 items-end">
                <span
                  className={`w-full rounded-t-[4px] ${own ? "bg-accent" : "bg-text-soft/35"}`}
                  style={{ height: `max(2px, ${(percent / peak) * 100}%)` }}
                />
              </span>
              <span
                aria-hidden="true"
                className={`mt-1 block text-center text-[11px] leading-none ${own ? "font-bold text-text" : "text-text-soft"}`}
              >
                {index === 6 ? "✕" : index + 1}
              </span>
              <span className="sr-only">{`${describe(index, percent)}${own ? ", to Twój wynik" : ""}`}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
