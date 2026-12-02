"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { deleteTitle, listTitles } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLoader } from "@/lib/admin/useLoader";
import { normalize, type TitleMode } from "@/lib/search";
import { ConfirmAction, EmptyState, LoadingRows, PageHeader, StatusMessage } from "./AdminUi";
import { CatalogImport } from "./CatalogImport";
import { ImportDialog } from "./ImportDialog";
import { TitleDialog } from "./TitleDialog";

const PAGE = 100;

export function TitlesPage({ mode }: { mode: TitleMode }) {
  const load = useCallback(() => listTitles(mode), [mode]);
  const { data, error, loading, reload } = useLoader(load);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const titles = useMemo(() => data ?? [], [data]);

  const filtered = useMemo(() => {
    const term = normalize(query);
    if (!term) return titles;
    return titles.filter((row) =>
      normalize(
        `${row.title} ${row.originalTitle ?? ""} ${row.englishTitle ?? ""} ${row.artist ?? ""} ${row.year}`,
      ).includes(term),
    );
  }, [titles, query]);

  const games = mode === "games";
  const music = mode === "music";
  const heading = games ? "Tytuły gier" : music ? "Piosenki" : "Tytuły filmów";

  return (
    <>
      <PageHeader
        title={heading}
        description="Baza podpowiedzi dla graczy. Każda zagadka musi wskazywać tytuł z tej listy."
        actions={
          <div className="flex flex-wrap gap-2">
            {mode !== "music" && (
              <CatalogImport
                mode={mode}
                onDone={(text) => {
                  setMessage({ kind: "success", text });
                  reload();
                }}
                onError={(text) => {
                  setMessage({ kind: "error", text });
                  reload();
                }}
              />
            )}
            <ImportDialog
              mode={mode}
              onImported={(text) => {
                setMessage({ kind: "success", text });
                reload();
              }}
            />
            <TitleDialog
              mode={mode}
              onSaved={() => {
                setMessage({ kind: "success", text: "Dodano tytuł." });
                reload();
              }}
              trigger={
                <Button>
                  <Plus />
                  Nowy tytuł
                </Button>
              }
            />
          </div>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Szukaj tytułu"
            placeholder="Szukaj po tytule lub roku"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(PAGE);
            }}
            className="pl-9"
          />
        </div>
        {!loading && (
          <p className="text-sm text-muted-foreground tabular-nums">
            {filtered.length} z {titles.length}
          </p>
        )}
      </div>
      <div className="mb-4 space-y-2">
        {error && <StatusMessage kind="error">{error}</StatusMessage>}
        {message && <StatusMessage kind={message.kind}>{message.text}</StatusMessage>}
      </div>
      {loading ? (
        <LoadingRows label="Ładowanie tytułów" />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={query ? "Brak pasujących tytułów" : "Baza jest pusta"}
          description={query ? "Sprawdź pisownię albo dodaj nowy tytuł." : "Dodaj pierwszy tytuł albo uruchom seed."}
        />
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tytuł</TableHead>
                <TableHead className="hidden md:table-cell">Tytuł oryginalny</TableHead>
                <TableHead className="text-right">Rok</TableHead>
                {games && <TableHead className="hidden lg:table-cell">Platforma</TableHead>}
                {music && <TableHead>Wykonawca</TableHead>}
                <TableHead className="hidden text-right sm:table-cell">Zagadki</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Akcje</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.slice(0, limit).map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.title}</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{row.originalTitle}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.year}</TableCell>
                  {games && (
                    <TableCell className="hidden text-muted-foreground lg:table-cell">{row.platform}</TableCell>
                  )}
                  {music && <TableCell className="text-muted-foreground">{row.artist}</TableCell>}
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">{row.puzzles}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <TitleDialog
                        mode={mode}
                        initial={row}
                        onSaved={() => {
                          setMessage({ kind: "success", text: `Zapisano „${row.title}”.` });
                          reload();
                        }}
                        trigger={
                          <Button variant="ghost" size="icon-sm" aria-label={`Edytuj ${row.title}`}>
                            <Pencil />
                          </Button>
                        }
                      />
                      <ConfirmAction
                        title={`Usunąć „${row.title}”?`}
                        description={
                          row.puzzles > 0
                            ? "Tego tytułu używa zagadka, więc nie da się go usunąć. Najpierw zmień albo usuń zagadkę."
                            : "Tytuł zniknie z podpowiedzi dla graczy."
                        }
                        confirmLabel="Usuń tytuł"
                        onConfirm={async () => {
                          const result = await deleteTitle(row.id);
                          setMessage(
                            result.ok
                              ? { kind: "success", text: `Usunięto „${row.title}”.` }
                              : { kind: "error", text: result.error },
                          );
                          if (result.ok) reload();
                        }}
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Usuń ${row.title}`}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 />
                          </Button>
                        }
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {filtered.length > limit && (
            <div className="border-t p-3 text-center">
              <Button variant="ghost" onClick={() => setLimit((value) => value + PAGE)}>
                Pokaż kolejne {Math.min(PAGE, filtered.length - limit)}
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
