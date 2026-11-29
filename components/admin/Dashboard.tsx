"use client";

import { CalendarCheck, CalendarX, Plus } from "lucide-react";
import Link from "next/link";
import { cn } from "cn";
import { getOverview } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { addDays, formatPolishDate } from "@/lib/date";
import { useLoader } from "@/lib/admin/useLoader";
import { MODES } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { LoadingRows, PageHeader, Section, StatusMessage } from "./AdminUi";

const weekday = new Intl.DateTimeFormat("pl-PL", { weekday: "short", timeZone: "UTC" });
const dayOfMonth = new Intl.DateTimeFormat("pl-PL", { day: "numeric", timeZone: "UTC" });

type ModeOverview = {
  total: number;
  scheduled: number;
  hasToday: boolean;
  lastScheduled: string | null;
  titles: number;
  dates: string[];
};

function Calendar({ mode, today, dates }: { mode: Mode; today: string; dates: string[] }) {
  const taken = new Set(dates);
  const days = Array.from({ length: 14 }, (_, index) => addDays(today, index));
  return (
    <ol className="grid grid-cols-7 gap-1.5" aria-label="Najbliższe 14 dni">
      {days.map((date) => {
        const has = taken.has(date);
        const day = new Date(`${date}T00:00:00Z`);
        return (
          <li key={date}>
            <Link
              href={has ? `/admin/puzzles/${mode}` : `/admin/puzzles/${mode}/new?date=${date}`}
              aria-label={`${formatPolishDate(date)}: ${has ? "zagadka gotowa" : "brak zagadki, dodaj"}`}
              className={cn(
                "flex flex-col items-center rounded-md border px-1 py-2 text-center text-xs transition-colors",
                has
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "border-dashed text-muted-foreground hover:border-primary hover:text-foreground",
                date === today && "ring-2 ring-ring ring-offset-2 ring-offset-card",
              )}
            >
              <span className="capitalize">{weekday.format(day).replace(".", "")}</span>
              <span className="text-base font-semibold tabular-nums">{dayOfMonth.format(day)}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function ModeSummary({ mode, today, data }: { mode: Mode; today: string; data: ModeOverview }) {
  return (
    <Section
      title={MODES[mode].label}
      description={
        data.lastScheduled
          ? `Zagadki zaplanowane do ${formatPolishDate(data.lastScheduled)}.`
          : "Brak zaplanowanych zagadek."
      }
      actions={
        <Button asChild size="sm">
          <Link href={`/admin/puzzles/${mode}/new`}>
            <Plus />
            Nowa zagadka
          </Link>
        </Button>
      }
    >
      <dl className="mb-5 grid grid-cols-3 gap-4">
        {[
          ["Wszystkie", data.total],
          ["Zaplanowane", data.scheduled],
          ["Tytuły w bazie", data.titles],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className={cn("mb-4 flex items-center gap-2 text-sm", data.hasToday ? "text-foreground" : "text-destructive")}>
        {data.hasToday ? (
          <CalendarCheck aria-hidden="true" className="size-4 text-emerald-500" />
        ) : (
          <CalendarX aria-hidden="true" className="size-4" />
        )}
        {data.hasToday ? "Dzisiejsza zagadka jest gotowa." : "Brak zagadki na dziś. Gracze zobaczą pusty ekran."}
      </p>
      <Calendar mode={mode} today={today} dates={data.dates} />
    </Section>
  );
}

export function Dashboard() {
  const { data, error, loading } = useLoader(getOverview);
  return (
    <>
      <PageHeader
        title="Pulpit"
        description="Stan zagadek na dziś i dwa najbliższe tygodnie. Kliknij pusty dzień, żeby zaplanować zagadkę."
      />
      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {loading ? (
        <LoadingRows rows={6} label="Ładowanie pulpitu" />
      ) : (
        data && (
          <div className="grid gap-6 xl:grid-cols-3">
            <ModeSummary mode="movies" today={data.today} data={data.movies} />
            <ModeSummary mode="cast" today={data.today} data={data.cast} />
            <ModeSummary mode="plot" today={data.today} data={data.plot} />
            <ModeSummary mode="games" today={data.today} data={data.games} />
            <ModeSummary mode="music" today={data.today} data={data.music} />
          </div>
        )
      )}
    </>
  );
}
