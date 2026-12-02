"use client";

import { Clapperboard, Images, ListPlus, LoaderCircle, Save, Trash2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ClipboardEvent } from "react";
import {
  deletePuzzle,
  discardUploads,
  findStock,
  getPuzzle,
  listPuzzles,
  listTitles,
  savePuzzle,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadImage } from "@/lib/admin/upload";
import { useLoader } from "@/lib/admin/useLoader";
import { addDays, formatPolishDate, isIsoDate, puzzleNumber, warsawDate } from "@/lib/date";
import { hasStock } from "@/lib/admin/stock";
import { CLUE_LIMIT, HINTS, clueFields } from "@/lib/hints";
import { MODES, PLOT_COUNT, lineCount, startLines, titleMode } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import type { PlotDraft } from "@/lib/admin/plotPrompt";
import { ConfirmAction, LoadingRows, PageHeader, Section, StatusMessage } from "./AdminUi";
import { ClaudeClues } from "./ClaudeClues";
import { ImageSlot, type StoredImage } from "./ImageSlot";
import { PuzzleStatus } from "./PuzzleList";
import { TitlePicker } from "./TitlePicker";
import { StockPicker, download } from "./StockPicker";

const FRAMES = 6;
const FRAME_HINTS = ["najtrudniejszy", "bardzo trudny", "trudny", "średni", "łatwy", "najłatwiejszy"];
const LINE_HINTS = ["najtrudniejsza", "bardzo trudna", "trudna", "średnia", "łatwa", "najłatwiejsza"];

function lineHint(mode: Mode, index: number) {
  const start = startLines(mode);
  if (start === 1) return LINE_HINTS[index];
  return index < start ? "widać na starcie" : `po ${index - start + 1}. próbie`;
}

const LINE_COPY: Partial<Record<Mode, { section: string; item: string; description: string; header: string }>> = {
  music: {
    section: "Linijki tekstu",
    item: "Linijka",
    header: "Wybierz odpowiedź, datę i 6 linijek tekstu od najtrudniejszej do najłatwiejszej.",
    description:
      "Linijkę 1 widać na starcie, każda kolejna podpowiada więcej. Wpisuj krótkie cytaty, najwyżej 160 znaków. Możesz wkleić cały fragment naraz, kolejne linie trafią do kolejnych pól.",
  },
  cast: {
    section: "Obsada",
    item: "Aktor",
    header: "Wybierz film i datę. Obsadę wczytamy z TMDB, od epizodów do gwiazdy.",
    description:
      "Wpisz 8 aktorów od epizodów do gwiazdy. Pierwszych trzech widać na starcie, każda próba odsłania kolejnego. Po wybraniu filmu obsada wczyta się sama z TMDB, możesz ją poprawić albo wkleić własną listę.",
  },
  plot: {
    section: "Wskazówki o fabule",
    item: "Wskazówka",
    header: "Wybierz film i datę. Wskazówki o fabule ułożymy z TMDB, od ogółu do szczegółu.",
    description:
      "7 wskazówek od ogółu do szczegółu. Na starcie widać gatunek z dekadą i pierwszy fragment fabuły, każda próba odsłania kolejną. Fabułę bierzemy z polskiej Wikipedii (albo z opisu TMDB, gdy jej brak), a tytuł, imiona i nazwy własne zastępujemy znakami ___. Sprawdź, czy zdania są zrozumiałe i nie zdradzają za dużo.",
  },
};

type Frames = (StoredImage | null)[];

export function firstFreeDate(taken: string[], today: string) {
  const used = new Set(taken);
  let date = today;
  while (used.has(date)) date = addDays(date, 1);
  return date;
}

export function PuzzleEditor({ mode, id, initialDate }: { mode: Mode; id?: string; initialDate?: string }) {
  const router = useRouter();
  const today = warsawDate();
  const base = `/admin/puzzles/${mode}`;

  const loadTitles = useCallback(() => listTitles(titleMode(mode)), [mode]);
  const titles = useLoader(loadTitles);
  const loadPuzzles = useCallback(() => listPuzzles(mode), [mode]);
  const puzzles = useLoader(loadPuzzles);

  const [loaded, setLoaded] = useState(!id);
  const [autoDated, setAutoDated] = useState(Boolean(id) || Boolean(initialDate && isIsoDate(initialDate)));
  const [date, setDate] = useState(initialDate && isIsoDate(initialDate) ? initialDate : "");
  const [titleId, setTitleId] = useState<string | null>(null);
  const [frames, setFrames] = useState<Frames>(Array(FRAMES).fill(null));
  const lineTotal = lineCount(mode);
  const [lines, setLines] = useState<string[]>(Array(lineCount(mode)).fill(""));
  const [clues, setClues] = useState<Record<string, string>>({});
  const music = mode === "music";
  const lineCopy = LINE_COPY[mode];
  const lineMode = MODES[mode].view === "lines";
  const movieLines = mode === "cast" || mode === "plot";
  const [poster, setPoster] = useState<StoredImage | null>(null);
  const [autoLines, setAutoLines] = useState<string[]>([]);
  const [source, setSource] = useState<{ label: string; url: string } | null>(null);
  const [draft, setDraft] = useState<PlotDraft | null>(null);
  const [linesState, setLinesState] = useState<"idle" | "loading">("idle");
  const [linesNote, setLinesNote] = useState<string | null>(null);
  const [stockRun, setStockRun] = useState(0);
  const [autoClues, setAutoClues] = useState<Record<string, string>>({});
  const [autoPoster, setAutoPoster] = useState<string | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const fresh = useRef<Set<string>>(new Set());
  const multi = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getPuzzle(id).then((result) => {
      if (!active) return;
      if (!result.ok || !result.data) {
        setMessage({ kind: "error", text: result.ok ? "Ta zagadka już nie istnieje." : result.error });
      } else {
        const puzzle = result.data;
        setDate(puzzle.date);
        setTitleId(puzzle.titleId);
        setFrames(Array.from({ length: FRAMES }, (_, index) => puzzle.frames[index] ?? null));
        setLines(Array.from({ length: lineCount(mode) }, (_, index) => puzzle.lines[index] ?? ""));
        setClues(puzzle.clues ?? {});
        setPoster(puzzle.poster);
        setSource(puzzle.source);
      }
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [id, mode]);

  const takenDates = useMemo(
    () => (puzzles.data ?? []).filter((row) => row.id !== id).map((row) => row.date),
    [puzzles.data, id],
  );
  const suggested = firstFreeDate(takenDates, today);
  const dateTaken = Boolean(date) && takenDates.includes(date);
  if (!autoDated && puzzles.data) {
    setAutoDated(true);
    setDate(suggested);
  }
  const reused = titleId ? (puzzles.data ?? []).find((row) => row.id !== id && row.titleId === titleId) : undefined;

  const setBusyKey = (key: string, value: boolean) =>
    setBusy((current) => {
      const next = new Set(current);
      if (value) next.add(key);
      else next.delete(key);
      return next;
    });

  const upload = async (key: string, file: File, apply: (image: StoredImage) => void) => {
    setBusyKey(key, true);
    try {
      const storageId = await uploadImage(file);
      fresh.current.add(storageId);
      apply({ id: storageId, url: URL.createObjectURL(file) });
      setMessage(null);
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error ? error.message : "Nie udało się wgrać pliku." });
    } finally {
      setBusyKey(key, false);
    }
  };

  const setFrame = (index: number, image: StoredImage | null) =>
    setFrames((current) => current.map((frame, position) => (position === index ? image : frame)));

  const move = (index: number, offset: number) =>
    setFrames((current) => {
      const next = [...current];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });

  const uploadMany = async (picked: File[]) => {
    const files = [...picked].sort((a, b) => a.name.localeCompare(b.name, "pl", { numeric: true }));
    const empty = frames.flatMap((frame, index) => (frame ? [] : [index]));
    const queue = files.slice(0, empty.length);
    await Promise.all(queue.map((file, i) => upload(`frame-${empty[i]}`, file, (image) => setFrame(empty[i], image))));
    if (files.length > empty.length) {
      setMessage({ kind: "error", text: `Wolnych miejsc: ${empty.length}. Wgrałem tylko pierwsze pliki.` });
    }
  };

  const missing = [
    !titleId && "wybierz odpowiedź",
    !isIsoDate(date) && "ustaw datę publikacji",
    dateTaken && "zmień datę, bo jest zajęta",
    lineMode
      ? lines.some((line) => !line.trim()) &&
        `wpisz wszystkie linijki (${lines.filter((line) => line.trim()).length}/${lineTotal})`
      : frames.some((frame) => !frame) && `wgraj wszystkie kadry (${frames.filter(Boolean).length}/6)`,
  ].filter(Boolean) as string[];

  const pasteFrames = useEffectEvent((event: globalThis.ClipboardEvent) => {
    const files = Array.from(event.clipboardData?.files ?? []).filter((file) => file.type.startsWith("image/"));
    if (files.length === 0) return;
    event.preventDefault();
    void uploadMany(files);
  });

  useEffect(() => {
    if (lineMode) return;
    const onPaste = (event: globalThis.ClipboardEvent) => pasteFrames(event);
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [lineMode]);

  const pasteLines = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    const parts = event.clipboardData
      .getData("text")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (parts.length < 2) return;
    event.preventDefault();
    setLines((current) =>
      current.map((item, position) =>
        position >= index && position - index < parts.length ? parts[position - index].slice(0, 160) : item,
      ),
    );
  };

  const chooseAnswer = (next: string | null) => {
    if (next === titleId) return;
    setTitleId(next);
    setClues((current) => {
      const kept = { ...current };
      for (const [key, value] of Object.entries(autoClues)) if (kept[key] === value) kept[key] = "";
      return kept;
    });
    setAutoClues({});
    if (autoPoster && poster?.id === autoPoster) {
      setPoster(null);
      if (fresh.current.has(autoPoster)) {
        fresh.current.delete(autoPoster);
        void discardUploads([autoPoster]);
      }
    }
    setAutoPoster(null);
    setStockRun((run) => run + 1);
    if (movieLines && next) void loadLines(next);
  };

  const fillClues = (found: Record<string, string>) => {
    const next = { ...clues };
    const applied: Record<string, string> = {};
    for (const [key, value] of Object.entries(found)) {
      if (!next[key]?.trim() || next[key] === autoClues[key]) {
        next[key] = value;
        applied[key] = value;
      }
    }
    setClues(next);
    setAutoClues(applied);
  };

  const loadLines = async (chosen: string | null = titleId) => {
    const entry = (titles.data ?? []).find((row) => (row.id as string) === chosen);
    if (!entry || !movieLines) return;
    setLinesState("loading");
    setLinesNote(null);
    const result = await findStock("movies", {
      title: entry.title,
      originalTitle: entry.originalTitle,
      englishTitle: entry.englishTitle,
      year: entry.year,
    });
    setLinesState("idle");
    if (!result.ok) {
      setLinesNote(result.error);
      return;
    }
    const found = result.data;
    if (!found) {
      setLinesNote("TMDB nie zna tego filmu. Wpisz wskazówki ręcznie.");
      return;
    }
    fillClues(found.clues);
    setDraft(found.plot ?? null);
    const fresh = (found.lines?.[mode as "cast" | "plot"] ?? []).slice(0, lineTotal);
    const keep = lines.some((line, index) => line.trim() && line !== autoLines[index]);
    if (!keep) {
      setLines(Array.from({ length: lineTotal }, (_, index) => fresh[index] ?? ""));
      setSource(found.source ?? null);
    }
    setAutoLines(fresh);
    setLinesNote(
      fresh.length < lineTotal
        ? `TMDB dało tylko ${fresh.length} z ${lineTotal} wskazówek. Uzupełnij resztę ręcznie.`
        : found.rewritten
          ? "Wczytano z TMDB, a fabułę prostym językiem przepisał Claude. Sprawdź i popraw przed zapisem."
          : "Wczytano z TMDB. Sprawdź i popraw przed zapisem.",
    );
    if (found.poster && !poster) {
      const url = found.poster;
      await upload("poster", await download(url, "plakat.jpg", "TMDB"), (image) => {
        setPoster(image);
        setAutoPoster(image.id);
      }).catch(() => {});
    }
  };

  const save = async (next = false) => {
    if (missing.length) {
      setMessage({ kind: "error", text: `Zanim zapiszesz: ${missing.join(", ")}.` });
      return;
    }
    setSaving(true);
    const result = await savePuzzle({
      id,
      mode,
      date,
      titleId: titleId!,
      frames: lineMode ? [] : frames.map((frame) => frame!.id),
      lines: lineMode ? lines.map((line) => line.trim()) : undefined,
      clues,
      poster: poster?.id,
      source: mode === "plot" && source ? source : undefined,
    });
    setSaving(false);
    if (!result.ok) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    fresh.current.clear();
    setMessage({ kind: "success", text: `Zapisano zagadkę #${puzzleNumber(date)} na ${formatPolishDate(date)}.` });
    if (next) router.push(`${base}/new?date=${firstFreeDate([...takenDates, date], today)}`);
    else if (!id) router.replace(`${base}/${result.data}`);
  };

  const cancel = async () => {
    if (fresh.current.size) await discardUploads([...fresh.current]);
    router.push(base);
  };

  if (!loaded || titles.loading) {
    return <LoadingRows rows={6} label="Ładowanie zagadki" />;
  }

  const number = isIsoDate(date) ? puzzleNumber(date) : null;
  const titleEntries = (titles.data ?? []).map((row) => ({ ...row, id: row.id as string }));
  const answer = titleEntries.find((entry) => entry.id === titleId);

  return (
    <>
      <PageHeader
        title={id ? `Zagadka #${number ?? ""}: ${MODES[mode].label}` : `Nowa zagadka: ${MODES[mode].label}`}
        description={lineCopy?.header ?? "Wybierz odpowiedź, datę i 6 kadrów od najtrudniejszego do najłatwiejszego."}
        actions={
          id && (
            <ConfirmAction
              title="Usunąć tę zagadkę?"
              description="Zagadka zniknie razem z kadrami i plakatem."
              confirmLabel="Usuń zagadkę"
              onConfirm={async () => {
                const result = await deletePuzzle(id);
                if (result.ok) router.push(base);
                else setMessage({ kind: "error", text: result.error });
              }}
              trigger={
                <Button variant="outline" className="text-destructive">
                  <Trash2 />
                  Usuń
                </Button>
              }
            />
          )
        }
      />

      <div className="space-y-6">
        {titles.error && <StatusMessage kind="error">{titles.error}</StatusMessage>}

        <Section title="Odpowiedź" description="Tytuł, który gracze muszą odgadnąć.">
          <TitlePicker
            mode={titleMode(mode)}
            titles={titleEntries}
            selectedId={titleId}
            onSelect={chooseAnswer}
            onCreated={(newId) => {
              chooseAnswer(newId);
              titles.reload();
            }}
          />
          {reused && (
            <p className="mt-3 flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
              <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
              Ten tytuł był już odpowiedzią w zagadce #{reused.number} ({formatPolishDate(reused.date)}).
            </p>
          )}
        </Section>

        <Section
          title="Podpowiedzi"
          description={`Gracz odsłania je po kolei, każdą po obejrzeniu reklamy: ${HINTS[mode]
            .map((kind) => kind.label.toLowerCase())
            .join(", ")}. Rok${music ? " i wykonawcę" : ""} bierzemy z odpowiedzi, puste pole pomijamy.`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {clueFields(mode).map((kind) => (
              <div key={kind.key} className="space-y-2">
                <Label htmlFor={`clue-${kind.key}`}>{kind.label}</Label>
                <Input
                  id={`clue-${kind.key}`}
                  value={clues[kind.key] ?? ""}
                  maxLength={CLUE_LIMIT}
                  placeholder={kind.placeholder}
                  onChange={(event) => setClues((current) => ({ ...current, [kind.key]: event.target.value }))}
                />
              </div>
            ))}
          </div>
        </Section>

        <Section title="Publikacja" description="Zagadka pojawi się o północy czasu polskiego w wybranym dniu.">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <Label htmlFor="puzzle-date">Data publikacji</Label>
              <Input
                id="puzzle-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="w-48"
                aria-describedby="puzzle-date-note"
              />
            </div>
            {date !== suggested && (
              <Button type="button" variant="outline" onClick={() => setDate(suggested)}>
                Najbliższy wolny dzień: {formatPolishDate(suggested)}
              </Button>
            )}
          </div>
          <div id="puzzle-date-note" className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {number !== null && (
              <>
                <span className="tabular-nums">Numer zagadki: #{number}</span>
                <PuzzleStatus published={date <= today} sample={false} />
              </>
            )}
            {dateTaken && <span className="text-destructive">Na ten dzień jest już zagadka w tym trybie.</span>}
            {id && number !== null && date <= today && (
              <span>Gracze już widzą tę zagadkę, więc zmiany zobaczą od razu.</span>
            )}
          </div>
        </Section>

        {lineMode && lineCopy ? (
          <Section
            title={lineCopy.section}
            description={lineCopy.description}
            actions={
              movieLines && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!titleId || linesState === "loading"}
                  onClick={() => void loadLines()}
                >
                  {linesState === "loading" ? <LoaderCircle className="animate-spin" /> : <Clapperboard />}
                  Wczytaj z TMDB
                </Button>
              )
            }
          >
            {linesNote && <p className="mb-3 text-sm text-muted-foreground">{linesNote}</p>}
            {mode === "plot" && source && (
              <p className="mb-3 text-sm text-muted-foreground">
                Źródło fabuły:{" "}
                <a href={source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                  {source.label}
                </a>{" "}
                (podpis pokaże się graczom po zakończeniu gry)
              </p>
            )}
            {mode === "plot" && draft && lineTotal >= PLOT_COUNT && (
              <ClaudeClues
                draft={draft}
                onInsert={(clues) =>
                  setLines((current) =>
                    current.map((line, index) => (index >= 1 && index <= clues.length ? clues[index - 1] : line)),
                  )
                }
              />
            )}
            <ol className="space-y-3">
              {lines.map((line, index) => (
                <li key={index} className="space-y-1.5">
                  <Label htmlFor={`line-${index}`}>
                    {lineCopy.item} {index + 1}{" "}
                    <span className="font-normal text-muted-foreground">({lineHint(mode, index)})</span>
                  </Label>
                  <Input
                    id={`line-${index}`}
                    value={line}
                    maxLength={160}
                    onPaste={(event) => pasteLines(index, event)}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((item, position) => (position === index ? event.target.value : item)),
                      )
                    }
                  />
                </li>
              ))}
            </ol>
          </Section>
        ) : (
          <Section
            title="Kadry"
            description="Kadr 1 widać na starcie, każdy kolejny jest łatwiejszy. Możesz upuścić kilka plików naraz (ułożą się według nazw) albo wkleić zrzut ekranu ze schowka (Ctrl+V). Zdjęcia zmniejszamy do 1920 px i zapisujemy jako WebP."
            actions={
              <>
                <input
                  ref={multi}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/avif"
                  className="sr-only"
                  tabIndex={-1}
                  aria-label="Wgraj kilka kadrów naraz"
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    void uploadMany(files);
                  }}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => multi.current?.click()}>
                  <Images />
                  Wgraj kilka naraz
                </Button>
              </>
            }
          >
            {hasStock(mode) && (
              <StockPicker
                key={stockRun}
                autoSearch={stockRun > 0}
                mode={mode}
                query={answer ? { title: answer.title, originalTitle: answer.originalTitle, year: answer.year } : null}
                freeSlots={frames.filter((frame) => !frame).length}
                hasPoster={Boolean(poster)}
                onFrames={uploadMany}
                onPoster={(file) =>
                  upload("poster", file, (image) => {
                    setPoster(image);
                    setAutoPoster(image.id);
                  })
                }
                onClues={fillClues}
              />
            )}
            <div
              className="grid grid-cols-2 gap-4 lg:grid-cols-3"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                void uploadMany(Array.from(event.dataTransfer.files ?? []));
              }}
            >
              {frames.map((frame, index) => (
                <ImageSlot
                  key={index}
                  label={`Kadr ${index + 1}`}
                  hint={FRAME_HINTS[index]}
                  image={frame}
                  busy={busy.has(`frame-${index}`)}
                  onFile={(file) => upload(`frame-${index}`, file, (image) => setFrame(index, image))}
                  onRemove={() => setFrame(index, null)}
                  onMoveLeft={index > 0 ? () => move(index, -1) : undefined}
                  onMoveRight={index < FRAMES - 1 ? () => move(index, 1) : undefined}
                />
              ))}
            </div>
          </Section>
        )}

        <Section
          title={MODES[mode].group === "movies" ? "Plakat" : "Okładka"}
          description="Opcjonalnie. Gracze zobaczą go po zakończeniu gry."
        >
          <div className="w-40">
            <ImageSlot
              label={MODES[mode].group === "movies" ? "Plakat" : "Okładka"}
              image={poster}
              busy={busy.has("poster")}
              aspect="poster"
              onFile={(file) => upload("poster", file, setPoster)}
              onRemove={() => setPoster(null)}
            />
          </div>
        </Section>

        {message && <StatusMessage kind={message.kind}>{message.text}</StatusMessage>}

        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
          {missing.length > 0 && (
            <p className="mr-auto text-sm text-muted-foreground">Brakuje: {missing.join(", ")}.</p>
          )}
          <Button type="button" variant="outline" onClick={cancel}>
            {id ? "Wróć do listy" : "Anuluj"}
          </Button>
          <Button type="button" variant="outline" onClick={() => save(true)} disabled={saving || busy.size > 0}>
            <ListPlus />
            Zapisz i dodaj następną
          </Button>
          <Button type="button" onClick={() => save()} disabled={saving || busy.size > 0}>
            <Save />
            {saving ? "Zapisuję" : "Zapisz zagadkę"}
          </Button>
        </div>
      </div>
    </>
  );
}
