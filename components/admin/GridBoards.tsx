"use client";

import { Dices, LoaderCircle, PencilLine, Save, X } from "lucide-react";
import { Fragment } from "react";
import { useCallback, useMemo, useState } from "react";
import { gridBoards, gridBuilderData, rerollGrid, setGridBoard, type GridDay } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLoader } from "@/lib/admin/useLoader";
import { formatPolishDate } from "@/lib/date";
import { categoryKey, categoryParts, type Category, type GridBuilderOptions } from "@/lib/grid";
import { LoadingRows, PageHeader, StatusMessage } from "./AdminUi";

function Labels({ items }: { items: { label: string }[] }) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => (
        <li key={item.label}>{item.label}</li>
      ))}
    </ul>
  );
}

function categoryText(category: Category) {
  const { kind, text } = categoryParts(category);
  return `${kind}: ${text}`;
}

function columnKindsAllowed(categories: Category[]) {
  if (new Set(categories.map(categoryKey)).size !== categories.length) return false;
  if (
    categories.some((category, index) =>
      categories.some(
        (other, otherIndex) => otherIndex !== index && category.kind !== "genre" && category.kind === other.kind,
      ),
    )
  ) {
    return false;
  }
  return !(
    categories.some((category) => category.kind === "animated") &&
    categories.some((category) => category.kind === "liveAction")
  );
}

function actorsAllowed(rows: Category[], cols: Category[]) {
  return [...rows, ...cols].filter((category) => category.kind === "actor").length <= 2;
}

export function GridBoards() {
  const load = useCallback(() => gridBoards(), []);
  const { data, error, loading } = useLoader(load);
  const [changed, setChanged] = useState<Record<string, GridDay>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [builderDate, setBuilderDate] = useState<string | null>(null);
  const [builder, setBuilder] = useState<GridBuilderOptions | null>(null);
  const [selectedRows, setSelectedRows] = useState<(string | null)[]>([null, null]);
  const [selectedCols, setSelectedCols] = useState<(string | null)[]>([null, null]);

  const categoriesByKey = useMemo(() => {
    const categories = [...(builder?.rows ?? []), ...(builder?.cols ?? [])];
    return new Map(categories.map((category) => [categoryKey(category), category]));
  }, [builder]);
  const compatible = useMemo(
    () => new Map(builder?.matches.map((match) => [`${match.row}|${match.col}`, match.answers]) ?? []),
    [builder],
  );
  const selectedRowCategories = selectedRows.map((key) => (key ? (categoriesByKey.get(key) ?? null) : null));
  const selectedColCategories = selectedCols.map((key) => (key ? (categoriesByKey.get(key) ?? null) : null));
  const hasMatch = (row: Category, col: Category) => compatible.has(`${categoryKey(row)}|${categoryKey(col)}`);
  const canSave =
    selectedRowCategories.every((category) => !!category) &&
    new Set(selectedRows.filter(Boolean)).size === 2 &&
    selectedColCategories.every((category) => !!category) &&
    actorsAllowed(
      selectedRowCategories.filter((category): category is Category => !!category),
      selectedColCategories.filter((category): category is Category => !!category),
    ) &&
    columnKindsAllowed(selectedColCategories.filter((category): category is Category => !!category)) &&
    selectedRowCategories.every((row) => selectedColCategories.every((col) => !!row && !!col && hasMatch(row, col)));

  const rowsForSlot = (slot: number) =>
    (builder?.rows ?? []).filter((category) => {
      const key = categoryKey(category);
      const proposed = selectedRows.map((selected, index) => (index === slot ? key : selected));
      const rows = proposed.flatMap((selected) =>
        selected ? [categoriesByKey.get(selected)].filter((item): item is Category => !!item) : [],
      );
      if (new Set(proposed.filter(Boolean)).size !== rows.length) return false;
      if (
        !actorsAllowed(
          rows,
          selectedColCategories.filter((col): col is Category => !!col),
        )
      )
        return false;
      if (selectedColCategories.some((col) => col && rows.some((row) => !hasMatch(row, col)))) return false;
      const compatibleCols = (builder?.cols ?? []).filter((col) => rows.every((row) => hasMatch(row, col)));
      return compatibleCols.some((first, index) =>
        compatibleCols.slice(index + 1).some((second) => columnKindsAllowed([first, second])),
      );
    });

  const colsForSlot = (slot: number) =>
    (builder?.cols ?? []).filter((category) => {
      const proposed = selectedCols.map((selected, index) => (index === slot ? categoryKey(category) : selected));
      const cols = proposed.flatMap((selected) =>
        selected ? [categoriesByKey.get(selected)].filter((item): item is Category => !!item) : [],
      );
      if (!columnKindsAllowed(cols)) return false;
      const rows = selectedRowCategories.filter((row): row is Category => !!row);
      if (!actorsAllowed(rows, cols)) return false;
      if (rows.some((row) => cols.some((col) => !hasMatch(row, col)))) return false;
      const compatibleRows = (builder?.rows ?? []).filter(
        (row) =>
          !cols.some((col) => categoryKey(col) === categoryKey(row)) &&
          !rows.some((selected) => categoryKey(selected) === categoryKey(row)) &&
          cols.every((col) => hasMatch(row, col)),
      );
      return compatibleRows.length >= 2 - rows.length;
    });

  const openBuilder = async (day: GridDay) => {
    setBuilderDate(null);
    setBusy(day.date);
    setMessage(null);
    const result = await gridBuilderData();
    setBusy(null);
    if (!result.ok) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    setBuilder(result.data);
    setBuilderDate(day.date);
    setSelectedRows([null, null]);
    setSelectedCols([null, null]);
  };

  const selectRow = (slot: number, value: string) => {
    const nextRows = selectedRows.map((current, index) => (index === slot ? value || null : current));
    setSelectedRows(nextRows);
    const rows = nextRows.flatMap((key) =>
      key ? [categoriesByKey.get(key)].filter((item): item is Category => !!item) : [],
    );
    setSelectedCols((current) =>
      current.map((key) => {
        const col = key ? categoriesByKey.get(key) : null;
        return col && rows.every((row) => hasMatch(row, col)) ? key : null;
      }),
    );
  };

  const save = async (date: string) => {
    const rows = selectedRowCategories.filter((category): category is Category => !!category);
    const cols = selectedColCategories.filter((category): category is Category => !!category);
    if (rows.length !== 2 || cols.length !== 2 || !columnKindsAllowed(cols)) return;
    setBusy(date);
    setMessage(null);
    const result = await setGridBoard(date, rows, cols);
    setBusy(null);
    if (!result.ok) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    setChanged((current) => ({ ...current, [date]: result.data }));
    setBuilderDate(null);
    setMessage({ kind: "success", text: `Zapisano układ planszy na ${formatPolishDate(date)}.` });
  };

  const reroll = async (date: string) => {
    setBusy(date);
    setBuilderDate(null);
    setMessage(null);
    const result = await rerollGrid(date);
    setBusy(null);
    if (!result.ok) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    setChanged((current) => ({ ...current, [date]: result.data }));
    setMessage({ kind: "success", text: `Przelosowano planszę na ${formatPolishDate(date)}.` });
  };

  const days = (data ?? []).map((day) => changed[day.date] ?? day);

  return (
    <>
      <PageHeader
        title="Siatka"
        description="Każda kratka musi mieć co najmniej 3 pasujące filmy. Przelosuj planszę albo dobierz kategorie ręcznie."
      />
      {message && <StatusMessage kind={message.kind}>{message.text}</StatusMessage>}
      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {loading && !data ? (
        <LoadingRows />
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dzień</TableHead>
                <TableHead>Wiersze</TableHead>
                <TableHead>Kolumny</TableHead>
                <TableHead className="text-right">Akcje</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {days.map((day) => (
                <Fragment key={day.date}>
                  <TableRow>
                    <TableCell className="align-top font-medium whitespace-nowrap">
                      {formatPolishDate(day.date)}
                    </TableCell>
                    {day.rows ? (
                      <>
                        <TableCell className="align-top">
                          <Labels items={day.rows} />
                        </TableCell>
                        <TableCell className="align-top">
                          <Labels items={day.cols} />
                        </TableCell>
                      </>
                    ) : (
                      <TableCell colSpan={2} className="text-muted-foreground">
                        Nie udało się ułożyć planszy. Spróbuj przelosować albo ustawić kategorie ręcznie.
                      </TableCell>
                    )}
                    <TableCell className="text-right align-top">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => void openBuilder(day)}
                        >
                          {busy === day.date && builderDate !== day.date ? (
                            <LoaderCircle className="animate-spin" />
                          ) : (
                            <PencilLine />
                          )}
                          Ustaw
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => void reroll(day.date)}
                        >
                          {busy === day.date && builderDate === null ? (
                            <LoaderCircle className="animate-spin" />
                          ) : (
                            <Dices />
                          )}
                          Przelosuj
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                  {builderDate === day.date && (
                    <TableRow key={`${day.date}-builder`}>
                      <TableCell colSpan={4} className="bg-muted/30 p-4 sm:p-6">
                        <div className="space-y-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h2 className="font-semibold">Ustaw kategorie planszy</h2>
                              <p className="mt-1 text-sm text-muted-foreground">
                                Wybieraj spośród kategorii, które mają co najmniej 3 wspólne filmy.
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Zamknij układanie planszy"
                              onClick={() => setBuilderDate(null)}
                            >
                              <X />
                            </Button>
                          </div>
                          {!builder ? (
                            <LoadingRows rows={2} label="Wczytywanie dostępnych kategorii" />
                          ) : (
                            <>
                              <div className="grid gap-5 lg:grid-cols-2">
                                <fieldset className="min-w-0 space-y-3">
                                  <legend className="mb-2 text-sm font-semibold">Wiersze</legend>
                                  {[0, 1].map((slot) => (
                                    <label key={`row-${slot}`} className="block space-y-1.5 text-sm">
                                      <span>Wiersz {slot + 1}</span>
                                      <select
                                        value={selectedRows[slot] ?? ""}
                                        onChange={(event) => selectRow(slot, event.target.value)}
                                        className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                      >
                                        <option value="">Wybierz kategorię</option>
                                        {rowsForSlot(slot).length ? (
                                          rowsForSlot(slot).map((category) => (
                                            <option key={categoryKey(category)} value={categoryKey(category)}>
                                              {categoryText(category)}
                                            </option>
                                          ))
                                        ) : (
                                          <option disabled>Brak pasujących kategorii</option>
                                        )}
                                      </select>
                                    </label>
                                  ))}
                                </fieldset>
                                <fieldset className="min-w-0 space-y-3">
                                  <legend className="mb-2 text-sm font-semibold">Kolumny</legend>
                                  {[0, 1].map((slot) => (
                                    <label key={`col-${slot}`} className="block space-y-1.5 text-sm">
                                      <span>Kolumna {slot + 1}</span>
                                      <select
                                        value={selectedCols[slot] ?? ""}
                                        onChange={(event) =>
                                          setSelectedCols((current) =>
                                            current.map((key, index) =>
                                              index === slot ? event.target.value || null : key,
                                            ),
                                          )
                                        }
                                        className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                                      >
                                        <option value="">Wybierz kategorię</option>
                                        {colsForSlot(slot).length ? (
                                          colsForSlot(slot).map((category) => (
                                            <option key={categoryKey(category)} value={categoryKey(category)}>
                                              {categoryText(category)}
                                            </option>
                                          ))
                                        ) : (
                                          <option disabled>Brak pasujących kategorii</option>
                                        )}
                                      </select>
                                    </label>
                                  ))}
                                </fieldset>
                              </div>
                              <ul className="grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
                                {selectedRowCategories.flatMap((row, rowIndex) =>
                                  selectedColCategories.flatMap((col, colIndex) => {
                                    if (!row || !col) return [];
                                    const count = compatible.get(`${categoryKey(row)}|${categoryKey(col)}`) ?? 0;
                                    return (
                                      <li key={`${rowIndex}-${colIndex}`}>
                                        {categoryText(row)} + {categoryText(col)}: {count} filmów
                                      </li>
                                    );
                                  }),
                                )}
                              </ul>
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="text-xs text-muted-foreground">
                                  Dostępne opcje zmieniają się wraz z wyborem kategorii.
                                </p>
                                <Button
                                  type="button"
                                  disabled={busy !== null || !canSave}
                                  onClick={() => void save(day.date)}
                                >
                                  {busy === day.date ? <LoaderCircle className="animate-spin" /> : <Save />}
                                  Zapisz układ
                                </Button>
                              </div>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
