"use client";

import { Dices, LoaderCircle, Pencil, X } from "lucide-react";
import { Fragment, useCallback, useState } from "react";
import { detectiveDays, listTitles, rerollDetective, setDetectiveFilm, type DetectiveDay } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLoader } from "@/lib/admin/useLoader";
import { formatPolishDate } from "@/lib/date";
import { LoadingRows, PageHeader, StatusMessage } from "./AdminUi";
import { TitlePicker } from "./TitlePicker";

export function DetectiveDays() {
  const load = useCallback(() => detectiveDays(), []);
  const loadTitles = useCallback(() => listTitles("movies"), []);
  const { data, error, loading } = useLoader(load);
  const { data: titles, error: titlesError, loading: titlesLoading, reload: reloadTitles } = useLoader(loadTitles);
  const [changed, setChanged] = useState<Record<string, DetectiveDay>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const reroll = async (date: string) => {
    setBusy(date);
    setMessage(null);
    const result = await rerollDetective(date);
    setBusy(null);
    if (!result.ok) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    setChanged((current) => ({ ...current, [date]: result.data }));
    setEditingDate(null);
    setMessage({ kind: "success", text: `Wylosowano film na ${formatPolishDate(date)}.` });
  };

  const toggleEditor = (date: string) => {
    setEditingDate((current) => (current === date ? null : date));
    setSelectedId(null);
    setMessage(null);
  };

  const saveFilm = async (date: string) => {
    if (!selectedId) return;
    setBusy(date);
    setMessage(null);
    const result = await setDetectiveFilm(date, selectedId);
    setBusy(null);
    if (!result.ok) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    setChanged((current) => ({ ...current, [date]: result.data }));
    setEditingDate(null);
    setSelectedId(null);
    setMessage({ kind: "success", text: `Ustawiono film „${result.data.title}” na ${formatPolishDate(date)}.` });
  };

  const days = (data ?? []).map((day) => changed[day.date] ?? day);

  return (
    <>
      <PageHeader
        title="Detektyw"
        description="Wybierz film z katalogu albo wylosuj go na konkretny dzień. Zmiana jest dostępna, dopóki nikt nie rozpocznie sprawy."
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
                <TableHead>Film</TableHead>
                <TableHead>Stan sprawy</TableHead>
                <TableHead className="text-right">Akcje</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {days.map((day) => (
                <Fragment key={day.date}>
                  <TableRow>
                    <TableCell className="font-medium whitespace-nowrap">{formatPolishDate(day.date)}</TableCell>
                    <TableCell>
                      {day.title ? (
                        <span>
                          {day.title}
                          {day.year ? ` (${day.year})` : ""}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Nie wybrano filmu</span>
                      )}
                    </TableCell>
                    <TableCell>{day.played ? "Rozpoczęta" : "Do rozegrania"}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant={editingDate === day.date ? "secondary" : "outline"}
                          size="sm"
                          disabled={busy !== null || day.played}
                          onClick={() => toggleEditor(day.date)}
                        >
                          {editingDate === day.date ? <X /> : <Pencil />}
                          {editingDate === day.date ? "Zamknij" : day.title ? "Zmień film" : "Wybierz film"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy !== null || day.played}
                          onClick={() => void reroll(day.date)}
                        >
                          {busy === day.date && editingDate !== day.date ? (
                            <LoaderCircle className="animate-spin" />
                          ) : (
                            <Dices />
                          )}
                          {day.title ? "Losuj ponownie" : "Wylosuj film"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                  {editingDate === day.date && (
                    <TableRow>
                      <TableCell colSpan={4} className="bg-muted/30 p-4">
                        <div className="mx-auto max-w-3xl space-y-3">
                          <div>
                            <h3 className="font-medium">Wybierz film na {formatPolishDate(day.date)}</h3>
                            <p className="text-sm text-muted-foreground">
                              Wyszukaj tytuł w katalogu filmów, a potem zatwierdź wybór.
                            </p>
                          </div>
                          {titlesLoading && <p className="text-sm text-muted-foreground">Ładowanie katalogu filmów…</p>}
                          {titlesError && <StatusMessage kind="error">{titlesError}</StatusMessage>}
                          {titles && (
                            <TitlePicker
                              mode="movies"
                              titles={titles}
                              selectedId={selectedId}
                              onSelect={setSelectedId}
                              onCreated={(id) => {
                                setSelectedId(id);
                                reloadTitles();
                              }}
                            />
                          )}
                          <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => toggleEditor(day.date)}>
                              Anuluj
                            </Button>
                            <Button
                              type="button"
                              disabled={!selectedId || busy !== null || titlesLoading}
                              onClick={() => void saveFilm(day.date)}
                            >
                              {busy === day.date && <LoaderCircle className="animate-spin" />}
                              Ustaw film
                            </Button>
                          </div>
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
