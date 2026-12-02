"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { saveTitle } from "@/app/admin/actions";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TitleMode } from "@/lib/search";
import { StatusMessage } from "./AdminUi";

export type EditableTitle = {
  id?: string;
  title: string;
  originalTitle?: string;
  englishTitle?: string;
  year?: number;
  platform?: string;
  artist?: string;
};

export function TitleDialog({
  mode,
  initial,
  trigger,
  onSaved,
}: {
  mode: TitleMode;
  initial?: EditableTitle;
  trigger: ReactNode;
  onSaved: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const editing = Boolean(initial?.id);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const result = await saveTitle({
      id: initial?.id,
      mode,
      title: String(form.get("title") ?? ""),
      originalTitle: String(form.get("originalTitle") ?? ""),
      englishTitle: String(form.get("englishTitle") ?? ""),
      year: Number(form.get("year")),
      platform: mode === "games" ? String(form.get("platform") ?? "") : undefined,
      artist: mode === "music" ? String(form.get("artist") ?? "") : undefined,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setOpen(false);
    onSaved(result.data);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edytuj tytuł" : "Nowy tytuł"}</DialogTitle>
          <DialogDescription>
            Tytuł pojawi się w podpowiedziach dla graczy. Polski tytuł jest główny, oryginalny pomaga w wyszukiwaniu.
          </DialogDescription>
        </DialogHeader>
        <form id="title-form" onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title-name">Tytuł polski</Label>
            <Input id="title-name" name="title" defaultValue={initial?.title} required autoFocus />
          </div>
          <div className="space-y-2">
            <Label htmlFor="title-original">Tytuł oryginalny</Label>
            <Input id="title-original" name="originalTitle" defaultValue={initial?.originalTitle} />
          </div>
          {mode === "movies" && (
            <div className="space-y-2">
              <Label htmlFor="title-english">English title</Label>
              <Input id="title-english" name="englishTitle" defaultValue={initial?.englishTitle} />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="title-year">Rok</Label>
              <Input
                id="title-year"
                name="year"
                type="number"
                inputMode="numeric"
                min={1880}
                max={2100}
                defaultValue={initial?.year}
                required
              />
            </div>
            {mode === "music" && (
              <div className="space-y-2">
                <Label htmlFor="title-artist">Wykonawca</Label>
                <Input
                  id="title-artist"
                  name="artist"
                  defaultValue={initial?.artist}
                  placeholder="np. Queen"
                  required
                />
              </div>
            )}
            {mode === "games" && (
              <div className="space-y-2">
                <Label htmlFor="title-platform">Platforma</Label>
                <Input
                  id="title-platform"
                  name="platform"
                  defaultValue={initial?.platform}
                  placeholder="np. PC, PS5, Switch"
                />
              </div>
            )}
          </div>
          {error && <StatusMessage kind="error">{error}</StatusMessage>}
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Anuluj
          </Button>
          <Button type="submit" form="title-form" disabled={busy}>
            {busy ? "Zapisuję" : editing ? "Zapisz zmiany" : "Dodaj tytuł"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
