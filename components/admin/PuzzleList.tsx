"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { deletePuzzle, listPuzzles } from "@/app/admin/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatPolishDate } from "@/lib/date";
import { useLoader } from "@/lib/admin/useLoader";
import { MODES } from "@/lib/modes";
import { normalize, type Mode } from "@/lib/search";
import { ConfirmAction, EmptyState, LoadingRows, PageHeader, StatusMessage } from "./AdminUi";

export function PuzzleStatus({ published, sample }: { published: boolean; sample: boolean }) {
  if (sample)
    return (
      <Badge variant="outline" className="text-muted-foreground">
        Przykładowa
      </Badge>
    );
  return published ? (
    <Badge variant="outline" className="border-emerald-500/40 text-emerald-600 dark:text-emerald-400">
      Opublikowana
    </Badge>
  ) : (
    <Badge variant="outline" className="border-primary/50">
      Zaplanowana
    </Badge>
  );
}

export function PuzzleList({ mode }: { mode: Mode }) {
  const load = useCallback(() => listPuzzles(mode), [mode]);
  const { data, setData, error, loading } = useLoader(load);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const puzzles = useMemo(() => data ?? [], [data]);
  const base = `/admin/puzzles/${mode}`;

  const filtered = useMemo(() => {
    const term = normalize(query);
    if (!term) return puzzles;
    return puzzles.filter((row) => normalize(`${row.title} ${row.number} ${row.date}`).includes(term));
  }, [puzzles, query]);

  return (
    <>
      <PageHeader
        title={`Zagadki: ${MODES[mode].label}`}
        description="Jedna zagadka na dzień. Zaplanowane zagadki gracze zobaczą o północy w dniu publikacji."
        actions={
          <Button asChild>
            <Link href={`${base}/new`}>
              <Plus />
              Nowa zagadka
            </Link>
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Szukaj zagadki"
            placeholder="Szukaj po tytule, numerze lub dacie"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-9"
          />
        </div>
        {!loading && (
          <p className="text-sm text-muted-foreground tabular-nums">
            {filtered.length} z {puzzles.length}
          </p>
        )}
      </div>
      <div className="mb-4 space-y-2">
        {error && <StatusMessage kind="error">{error}</StatusMessage>}
        {message && <StatusMessage kind={message.kind}>{message.text}</StatusMessage>}
      </div>
      {loading ? (
        <LoadingRows label="Ładowanie zagadek" />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={query ? "Brak pasujących zagadek" : "Nie ma jeszcze zagadek"}
          action={
            !query && (
              <Button asChild variant="outline">
                <Link href={`${base}/new`}>Dodaj pierwszą zagadkę</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Nr</TableHead>
                <TableHead>Tytuł</TableHead>
                <TableHead className="hidden sm:table-cell">Data</TableHead>
                <TableHead className="hidden md:table-cell">Status</TableHead>
                <TableHead className="hidden text-right lg:table-cell">Kadry</TableHead>
                <TableHead className="hidden text-right md:table-cell">Rozwiązali / gracze</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Akcje</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="tabular-nums text-muted-foreground">#{row.number}</TableCell>
                  <TableCell className="font-medium">
                    <Link href={`${base}/${row.id}`} className="underline-offset-4 hover:text-primary hover:underline">
                      {row.title}
                    </Link>
                    {row.year && <span className="ml-1.5 text-muted-foreground tabular-nums">({row.year})</span>}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{formatPolishDate(row.date)}</TableCell>
                  <TableCell className="hidden md:table-cell">
                    <PuzzleStatus published={row.published} sample={row.sample} />
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums lg:table-cell">{row.frameCount}/6</TableCell>
                  <TableCell className="hidden text-right tabular-nums md:table-cell">
                    {row.solved} / {row.players}
                    {row.solvedPercent !== null && (
                      <span className="ml-1 text-muted-foreground">({row.solvedPercent}% trafiło)</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button asChild variant="ghost" size="icon-sm" aria-label={`Edytuj ${row.title}`}>
                        <Link href={`${base}/${row.id}`}>
                          <Pencil />
                        </Link>
                      </Button>
                      <ConfirmAction
                        title={`Usunąć zagadkę #${row.number}?`}
                        description={`„${row.title}” z ${formatPolishDate(row.date)} zniknie razem z kadrami i plakatem. Gracze, którzy już ją rozegrali, zachowają swój wynik.`}
                        confirmLabel="Usuń zagadkę"
                        onConfirm={async () => {
                          const result = await deletePuzzle(row.id);
                          if (result.ok) {
                            setData((current) => (current ?? []).filter((entry) => entry.id !== row.id));
                            setMessage({ kind: "success", text: `Usunięto zagadkę #${row.number}.` });
                          } else {
                            setMessage({ kind: "error", text: result.error });
                          }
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
        </div>
      )}
    </>
  );
}
