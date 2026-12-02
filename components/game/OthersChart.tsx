import { FEATURES } from "@/lib/features";
import { useLocale } from "@/lib/i18n";

export type Distribution = {
  counts: number[];
  total: number;
  mistake?: { title: string; percent: number } | null;
};

export function playersLabel(count: number, locale: "pl" | "en" = "pl") {
  if (locale === "en") return `${count} ${count === 1 ? "player" : "players"}`;
  const tens = count % 100;
  const ones = count % 10;
  if (count === 1) return "1 gracz";
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return `${count} gracze`;
  return `${count} graczy`;
}

function describe(index: number, percent: number, locale: "pl" | "en") {
  return locale === "en"
    ? index === 6
      ? `Missed: ${percent}%`
      : `Attempt ${index + 1}: ${percent}%`
    : index === 6
      ? `Nie trafili: ${percent}%`
      : `W ${index + 1}. próbie: ${percent}%`;
}

export function OthersChart({ distribution, mine }: { distribution: Distribution; mine: number }) {
  const locale = useLocale();
  const { counts, total } = distribution;
  if (total === 0) return null;
  const percents = counts.map((count) => Math.round((count / total) * 100));
  const peak = Math.max(...percents, 1);

  return (
    <div className="mt-2.5 border-t border-line pt-2">
      <div className="flex items-baseline justify-between gap-3 text-xs text-text-soft">
        <p className="shrink-0">
          {locale === "en" ? "How others did" : "Jak poszło innym"}{" "}
          <span className="tabular">({playersLabel(total, locale)})</span>
        </p>
        {FEATURES.topMistake && distribution.mistake && (
          <p className="min-w-0 truncate text-right">
            {locale === "en" ? "Most common wrong answer:" : "Najczęściej mylono z:"}{" "}
            <span className="font-bold text-text">{distribution.mistake.title}</span>{" "}
            <span className="tabular">({distribution.mistake.percent}%)</span>
          </p>
        )}
      </div>
      <ol
        aria-label={locale === "en" ? "All players' results" : "Rozkład wyników wszystkich graczy"}
        className="mt-1.5 grid grid-cols-7 gap-1.5"
      >
        {percents.map((percent, index) => {
          const own = index === mine;
          return (
            <li key={index} title={describe(index, percent, locale)} className="min-w-0">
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
              <span className="sr-only">{`${describe(index, percent, locale)}${own ? (locale === "en" ? ", your result" : ", to Twój wynik") : ""}`}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
