"use client";

import { Check, Clapperboard, ImageDown, LoaderCircle } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { cn } from "cn";
import { findTmdbMovie } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { imageUrl, type TmdbMovie } from "@/lib/admin/tmdb";
import { StatusMessage } from "./AdminUi";

export type TmdbClues = { studio: string | null; director: string | null };

async function download(path: string, name: string) {
  const response = await fetch(imageUrl(path, "w1280"));
  if (!response.ok) throw new Error("Nie udało się pobrać obrazu z TMDB.");
  const blob = await response.blob();
  return new File([blob], name, { type: blob.type || "image/jpeg" });
}

export function TmdbPicker({
  query,
  freeSlots,
  hasPoster,
  onFrames,
  onPoster,
  onClues,
}: {
  query: { title: string; originalTitle?: string; year?: number } | null;
  freeSlots: number;
  hasPoster: boolean;
  onFrames: (files: File[]) => Promise<void>;
  onPoster: (file: File) => Promise<void>;
  onClues: (clues: TmdbClues) => void;
}) {
  const [movie, setMovie] = useState<TmdbMovie | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [state, setState] = useState<"idle" | "searching" | "adding">("idle");
  const [error, setError] = useState<string | null>(null);
  const [empty, setEmpty] = useState(false);

  const search = async () => {
    if (!query) return;
    setState("searching");
    setError(null);
    setEmpty(false);
    const result = await findTmdbMovie(query);
    setState("idle");
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMovie(result.data);
    setSelected([]);
    setEmpty(result.data === null);
    if (!result.data) return;
    onClues({ studio: result.data.studio, director: result.data.director });
    const poster = result.data.poster;
    if (poster && !hasPoster) await add(async () => onPoster(await download(poster, "tmdb-plakat.jpg")));
  };

  const toggle = (path: string) =>
    setSelected((current) =>
      current.includes(path)
        ? current.filter((item) => item !== path)
        : current.length < freeSlots
          ? [...current, path]
          : current,
    );

  async function add(work: () => Promise<void>) {
    setState("adding");
    setError(null);
    try {
      await work();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Nie udało się pobrać obrazu z TMDB.");
    } finally {
      setState("idle");
    }
  }

  const addFrames = () =>
    add(async () => {
      const files = await Promise.all(
        selected.map((path, index) => download(path, `tmdb-${String(index + 1).padStart(2, "0")}.jpg`)),
      );
      await onFrames(files);
      setSelected([]);
    });

  const addPoster = () =>
    add(async () => {
      if (movie?.poster) await onPoster(await download(movie.poster, "tmdb-plakat.jpg"));
    });

  return (
    <div className="mb-5 space-y-3 rounded-lg border border-dashed p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={search} disabled={!query || state !== "idle"}>
          {state === "searching" ? <LoaderCircle className="animate-spin" /> : <Clapperboard />}
          {movie ? "Szukaj ponownie w TMDB" : "Pobierz kadry z TMDB"}
        </Button>
        {!query && <p className="text-sm text-muted-foreground">Najpierw wybierz odpowiedź.</p>}
        {movie && (
          <p className="text-sm text-muted-foreground">
            Znaleziono: <span className="font-medium text-foreground">{movie.title}</span>
            {movie.year ? ` (${movie.year})` : ""}
            {movie.studio ? `, ${movie.studio}` : ""}
            {movie.director ? `, reż. ${movie.director}` : ""}
          </p>
        )}
      </div>
      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {empty && <p className="text-sm text-muted-foreground">TMDB nie zna tego tytułu. Wgraj kadry ręcznie.</p>}
      {movie && movie.stills.length === 0 && (
        <p className="text-sm text-muted-foreground">TMDB nie ma kadrów dla tego filmu.</p>
      )}
      {movie && movie.stills.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">
            Zaznacz kadry w kolejności od najtrudniejszego (wolne miejsca: {freeSlots}). Kadry bez napisów są na
            początku.
          </p>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" aria-label="Kadry z TMDB">
            {movie.stills.map((path, index) => {
              const position = selected.indexOf(path);
              return (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => toggle(path)}
                    aria-pressed={position >= 0}
                    aria-label={`Kadr z TMDB ${index + 1}`}
                    className={cn(
                      "relative block aspect-video w-full overflow-hidden rounded-md border-2 transition-colors",
                      position >= 0 ? "border-primary" : "border-transparent hover:border-muted-foreground/40",
                    )}
                  >
                    <Image
                      src={imageUrl(path, "w300")}
                      alt=""
                      fill
                      unoptimized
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
      {movie && (
        <div className="flex flex-wrap gap-2">
          {movie.stills.length > 0 && (
            <Button type="button" size="sm" onClick={addFrames} disabled={selected.length === 0 || state !== "idle"}>
              {state === "adding" ? <LoaderCircle className="animate-spin" /> : <Check />}
              Dodaj zaznaczone ({selected.length})
            </Button>
          )}
          {movie.poster && !hasPoster && (
            <Button type="button" size="sm" variant="outline" onClick={addPoster} disabled={state !== "idle"}>
              <ImageDown />
              Użyj plakatu z TMDB
            </Button>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Ten produkt korzysta z API TMDB, ale nie jest wspierany ani certyfikowany przez TMDB.
      </p>
    </div>
  );
}
