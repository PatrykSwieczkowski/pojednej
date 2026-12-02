"use client";

import { MAX_ATTEMPTS } from "@/lib/game";
import { useLocale } from "@/lib/i18n";

export function FrameStrip({
  revealed,
  active,
  onSelect,
}: {
  revealed: number;
  active: number;
  onSelect: (index: number) => void;
}) {
  const locale = useLocale();
  return (
    <div role="group" aria-label={locale === "en" ? "Revealed stills" : "Odsłonięte kadry"} className="flex gap-2">
      {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
        const open = index < revealed;
        const current = index === active;
        return (
          <button
            key={index}
            type="button"
            disabled={!open}
            aria-pressed={current}
            aria-label={
              locale === "en"
                ? open
                  ? `Show still ${index + 1}`
                  : `Still ${index + 1} is still covered`
                : open
                  ? `Pokaż kadr ${index + 1}`
                  : `Kadr ${index + 1} jeszcze zakryty`
            }
            onClick={() => onSelect(index)}
            className={`tabular h-11 flex-1 rounded-lg font-display text-xl font-bold transition-[background-color,color,transform] sm:max-w-16 ${
              current
                ? "bg-accent text-accent-ink"
                : open
                  ? "bg-ticket text-ticket-ink hover:-translate-y-0.5"
                  : "border-2 border-dashed border-line bg-ground/85 text-text-soft"
            }`}
          >
            {index + 1}
          </button>
        );
      })}
    </div>
  );
}
