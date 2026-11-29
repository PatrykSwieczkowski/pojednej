"use client";

import { Check, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createIndex, search, type TitleMode, type TitleEntry } from "@/lib/search";
import { TitleDialog } from "./TitleDialog";

export function TitlePicker({
  mode,
  titles,
  selectedId,
  onSelect,
  onCreated,
}: {
  mode: TitleMode;
  titles: TitleEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreated: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const index = useMemo(() => createIndex(titles), [titles]);
  const results = useMemo(() => search(index, query, 6), [index, query]);
  const selected = titles.find((title) => title.id === selectedId) ?? null;

  return (
    <div className="space-y-3">
      {selected && (
        <p className="flex items-center gap-2 rounded-lg border border-primary/50 bg-primary/10 px-3 py-2 text-sm">
          <Check aria-hidden="true" className="size-4 text-primary" />
          <span>
            Odpowiedź: <strong>{selected.title}</strong>{" "}
            <span className="text-muted-foreground tabular-nums">({selected.year})</span>
            {selected.originalTitle && <span className="text-muted-foreground">, {selected.originalTitle}</span>}
          </span>
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Szukaj tytułu odpowiedzi"
            placeholder={selected ? "Zmień odpowiedź: wpisz inny tytuł" : "Wpisz tytuł, np. matrix albo wiedzmin"}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-9"
          />
        </div>
        <TitleDialog
          mode={mode}
          initial={{ title: query }}
          onSaved={(id) => {
            setQuery("");
            onCreated(id);
          }}
          trigger={
            <Button type="button" variant="outline">
              <Plus />
              Nowy tytuł
            </Button>
          }
        />
      </div>
      {query && (
        <ul aria-label="Wyniki wyszukiwania" className="divide-y rounded-lg border">
          {results.length === 0 && (
            <li className="px-3 py-2.5 text-sm text-muted-foreground">
              Nie ma takiego tytułu w bazie. Dodaj go przyciskiem „Nowy tytuł”.
            </li>
          )}
          {results.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(entry.id);
                  setQuery("");
                }}
                className={cn(
                  "flex w-full items-baseline gap-2 px-3 py-2.5 text-left text-sm hover:bg-accent",
                  entry.id === selectedId && "bg-accent",
                )}
              >
                <span className="font-medium">{entry.title}</span>
                <span className="text-muted-foreground tabular-nums">({entry.year})</span>
                {entry.originalTitle && <span className="truncate text-muted-foreground">{entry.originalTitle}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
