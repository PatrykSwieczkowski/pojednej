"use client";

import { Dices, LoaderCircle } from "lucide-react";
import { useCallback, useState } from "react";
import { gridBoards, rerollGrid, type GridDay } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLoader } from "@/lib/admin/useLoader";
import { formatPolishDate } from "@/lib/date";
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

export function GridBoards() {
  const load = useCallback(() => gridBoards(), []);
  const { data, error, loading } = useLoader(load);
  const [changed, setChanged] = useState<Record<string, GridDay>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const reroll = async (date: string) => {
    setBusy(date);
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
        description="Plansze układają się same z popularnych filmów: w każdej kratce pasują co najmniej 3 filmy. Możesz przelosować planszę, dopóki nikt na niej nie zagrał."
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
                <TableRow key={day.date}>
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
                      Nie udało się ułożyć planszy. Spróbuj przelosować.
                    </TableCell>
                  )}
                  <TableCell className="text-right align-top">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy !== null}
                      onClick={() => void reroll(day.date)}
                    >
                      {busy === day.date ? <LoaderCircle className="animate-spin" /> : <Dices />}
                      Przelosuj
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
