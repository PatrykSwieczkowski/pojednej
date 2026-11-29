"use client";

import { ClipboardPaste } from "lucide-react";
import { useState } from "react";
import { importTitles } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { IMPORT_FORMAT, parseTitleList } from "@/lib/admin/titleList";
import type { TitleMode } from "@/lib/search";
import { StatusMessage } from "./AdminUi";

export function ImportDialog({ mode, onImported }: { mode: TitleMode; onImported: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const parsed = parseTitleList(mode, text);
    if (parsed.errors.length || parsed.rows.length === 0) {
      setErrors(parsed.errors.length ? parsed.errors : ["Wklej co najmniej jedną linię."]);
      return;
    }
    setBusy(true);
    const result = await importTitles(mode, parsed.rows);
    setBusy(false);
    if (!result.ok) {
      setErrors([result.error]);
      return;
    }
    setErrors([]);
    setText("");
    setOpen(false);
    onImported(`Dodano ${result.data.added}, pominięto ${result.data.skipped} (już były w bazie).`);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setErrors([]);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <ClipboardPaste />
          Wklej listę
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Wklej listę tytułów</DialogTitle>
          <DialogDescription>
            Jeden tytuł w linii, pola rozdzielone średnikiem albo tabulatorem: {IMPORT_FORMAT[mode]}. Tytuły, które już
            są w bazie, zostaną pominięte.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="title-list">Lista tytułów</Label>
          <textarea
            id="title-list"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={10}
            className="w-full rounded-md border bg-transparent px-3 py-2 font-mono text-sm shadow-xs focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          />
        </div>
        {errors.length > 0 && (
          <StatusMessage kind="error">
            {errors.slice(0, 5).join(" ")}
            {errors.length > 5 ? ` I jeszcze ${errors.length - 5} błędów.` : ""}
          </StatusMessage>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Anuluj
          </Button>
          <Button type="button" onClick={submit} disabled={busy}>
            {busy ? "Dodaję" : "Dodaj tytuły"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
