"use client";

import { Check, Clapperboard, ImageDown, LoaderCircle } from "lucide-react";
import Image from "next/image";
import { useEffect, useEffectEvent, useState } from "react";
import { cn } from "cn";
import { findStock } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { STOCK_SOURCES, type StockMatch, type StockMode, type StockQuery } from "@/lib/admin/stock";
import { cropBottom } from "@/lib/admin/upload";
import { StatusMessage } from "./AdminUi";

export async function download(url: string, name: string, source: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Nie udało się pobrać obrazu z ${source}.`);
  const blob = await response.blob();
  return new File([blob], name, { type: blob.type || "image/jpeg" });
}

export function StockPicker({
  autoSearch = false,
  mode,
  query,
  freeSlots,
  hasPoster,
  onFrames,
  onPoster,
  onClues,
}: {
  autoSearch?: boolean;
  mode: StockMode;
  query: StockQuery | null;
  freeSlots: number;
  hasPoster: boolean;
  onFrames: (files: File[]) => Promise<void>;
  onPoster: (file: File) => Promise<void>;
  onClues: (clues: Record<string, string>) => void;
}) {
  const copy = STOCK_SOURCES[mode];
  const [match, setMatch] = useState<StockMatch | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [state, setState] = useState<"idle" | "searching" | "adding">("idle");
  const [error, setError] = useState<string | null>(null);
  const [empty, setEmpty] = useState(false);
  const [trim, setTrim] = useState(false);

  async function add(work: () => Promise<void>) {
    setState("adding");
    setError(null);
    try {
      await work();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : `Nie udało się pobrać obrazu z ${copy.name}.`);
    } finally {
      setState("idle");
    }
  }

  const search = async () => {
    if (!query) return;
    setState("searching");
    setError(null);
    setEmpty(false);
    const result = await findStock(mode, query);
    setState("idle");
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMatch(result.data);
    setSelected([]);
    setEmpty(result.data === null);
    if (!result.data) return;
    onClues(result.data.clues);
    const poster = result.data.poster;
    if (poster && !hasPoster) await add(async () => onPoster(await download(poster, "okladka.jpg", copy.name)));
  };

  const searchOnStart = useEffectEvent(() => {
    void search();
  });

  useEffect(() => {
    if (!autoSearch) return;
    const id = window.setTimeout(() => searchOnStart(), 0);
    return () => window.clearTimeout(id);
  }, [autoSearch]);

  const toggle = (url: string) =>
    setSelected((current) =>
      current.includes(url)
        ? current.filter((item) => item !== url)
        : current.length < freeSlots
          ? [...current, url]
          : current,
    );

  const addFrames = () =>
    add(async () => {
      const files = await Promise.all(
        selected.map(async (url, index) => {
          const file = await download(url, `zrodlo-${String(index + 1).padStart(2, "0")}.jpg`, copy.name);
          return trim ? cropBottom(file) : file;
        }),
      );
      await onFrames(files);
      setSelected([]);
    });

  const addPoster = () =>
    add(async () => {
      if (match?.poster) await onPoster(await download(match.poster, "okladka.jpg", copy.name));
    });

  return (
    <div className="mb-5 space-y-3 rounded-lg border border-dashed p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={search} disabled={!query || state !== "idle"}>
          {state === "searching" ? <LoaderCircle className="animate-spin" /> : <Clapperboard />}
          {match ? `Szukaj ponownie w ${copy.name}` : copy.search}
        </Button>
        {!query && <p className="text-sm text-muted-foreground">Najpierw wybierz odpowiedź.</p>}
        {match && (
          <p className="text-sm text-muted-foreground">
            Znaleziono: <span className="font-medium text-foreground">{match.title}</span>
            {match.year ? ` (${match.year})` : ""}
            {match.details.map((detail) => `, ${detail}`).join("")}
          </p>
        )}
      </div>
      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {empty && <p className="text-sm text-muted-foreground">{copy.missing}</p>}
      {match && match.stills.length === 0 && <p className="text-sm text-muted-foreground">{copy.empty}</p>}
      {match && match.stills.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">
            Zaznacz {copy.stills} w kolejności od najtrudniejszego (wolne miejsca: {freeSlots}). {copy.order}{" "}
            Wszystkich: {match.stills.length}.
          </p>
          <ul
            className="grid max-h-[34rem] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 lg:grid-cols-6"
            aria-label={`Obrazy z ${copy.name}`}
          >
            {match.stills.map((still, index) => {
              const position = selected.indexOf(still.full);
              return (
                <li key={still.full}>
                  <button
                    type="button"
                    onClick={() => toggle(still.full)}
                    aria-pressed={position >= 0}
                    aria-label={`Obraz z ${copy.name} ${index + 1}`}
                    className={cn(
                      "relative block aspect-video w-full overflow-hidden rounded-md border-2 transition-colors",
                      position >= 0 ? "border-primary" : "border-transparent hover:border-muted-foreground/40",
                    )}
                  >
                    <Image
                      src={still.thumb}
                      alt=""
                      fill
                      unoptimized
                      loading="lazy"
                      sizes="200px"
                      className="object-cover"
                    />
                    {position >= 0 && (
                      <span className="absolute top-1 left-1 grid size-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                        {position + 1}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {match && (
        <div className="flex flex-wrap gap-2">
          {match.stills.length > 0 && (
            <Button type="button" size="sm" onClick={addFrames} disabled={selected.length === 0 || state !== "idle"}>
              {state === "adding" ? <LoaderCircle className="animate-spin" /> : <Check />}
              Dodaj zaznaczone ({selected.length})
            </Button>
          )}
          {match.stills.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={trim}
                onChange={(event) => setTrim(event.target.checked)}
                className="size-4 accent-primary"
              />
              Przytnij znak wodny (odcina dolne 12% obrazu)
            </label>
          )}
          {match.poster && !hasPoster && (
            <Button type="button" size="sm" variant="outline" onClick={addPoster} disabled={state !== "idle"}>
              <ImageDown />
              {copy.poster}
            </Button>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">{copy.credit}</p>
    </div>
  );
}
