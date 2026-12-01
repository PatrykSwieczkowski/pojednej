"use client";

import { Dices, LoaderCircle } from "lucide-react";
import { useCallback, useState } from "react";
import { detectiveDays, rerollDetective, type DetectiveDay } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLoader } from "@/lib/admin/useLoader";
import { formatPolishDate } from "@/lib/date";
import { LoadingRows, PageHeader, StatusMessage } from "./AdminUi";

export function DetectiveDays() {
  const load = useCallback(() => detectiveDays(), []);
  const { data, error, loading } = useLoader(load);
  const [changed, setChanged] = useState<Record<string, DetectiveDay>>({});
  const [busy, setBusy] = useState<string | null>(null);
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
    setMessage({ kind: "success", text: `Wylosowano film na ${formatPolishDate(date)}.` });
  };

  const days = (data ?? []).map((day) => changed[day.date] ?? day);

  return (
    <>
      <PageHeader
        title="Detektyw"
        description="Filmy na najbliższe dni wybierają się automatycznie. Możesz wylosować inny, dopóki nikt nie rozpoczął sprawy."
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
                <TableRow key={day.date}>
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
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy !== null || day.played}
                      onClick={() => void reroll(day.date)}
                    >
                      {busy === day.date ? <LoaderCircle className="animate-spin" /> : <Dices />}
                      {day.title ? "Losuj ponownie" : "Wylosuj film"}
                    </Button>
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
