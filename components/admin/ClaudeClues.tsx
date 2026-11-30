"use client";

import { ClipboardCopy, ExternalLink, WandSparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { STORY_COUNT, bannedNames, chatPrompt, readReply, type PlotDraft } from "@/lib/admin/plotPrompt";

export function ClaudeClues({ draft, onInsert }: { draft: PlotDraft; onInsert: (clues: string[]) => void }) {
  const [reply, setReply] = useState("");
  const [note, setNote] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(chatPrompt(draft));
      setNote({ kind: "info", text: "Skopiowano. Wklej polecenie na claude.ai, a odpowiedź wklej poniżej." });
    } catch {
      setNote({ kind: "error", text: "Przeglądarka nie pozwoliła skopiować. Spróbuj ponownie." });
    }
  };

  const insert = () => {
    const clues = readReply(reply, bannedNames(draft));
    if (clues.length !== STORY_COUNT) {
      setNote({
        kind: "error",
        text: `Potrzebne są dokładnie ${STORY_COUNT} wskazówki, każda w osobnej linii. Rozpoznano ${clues.length}.`,
      });
      return;
    }
    onInsert(clues);
    setReply("");
    setNote({ kind: "info", text: "Wstawiono wskazówki 2-5. Sprawdź je przed zapisem." });
  };

  return (
    <div className="mb-4 space-y-3 rounded-lg border border-dashed p-3">
      <p className="text-sm text-muted-foreground">
        Fabuła z Wikipedii brzmi jak encyklopedia. Skopiuj polecenie, wklej je na claude.ai, a Claude napisze{" "}
        {STORY_COUNT} proste wskazówki bez imion.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
          <ClipboardCopy />
          Kopiuj polecenie dla Claude
        </Button>
        <Button type="button" variant="ghost" size="sm" asChild>
          <a href="https://claude.ai/new" target="_blank" rel="noreferrer">
            <ExternalLink />
            Otwórz claude.ai
          </a>
        </Button>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="claude-reply">Odpowiedź Claude</Label>
        <textarea
          id="claude-reply"
          value={reply}
          rows={4}
          placeholder="Wklej tu 4 linijki od Claude"
          onChange={(event) => setReply(event.target.value)}
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </div>
      <Button type="button" size="sm" disabled={!reply.trim()} onClick={insert}>
        <WandSparkles />
        Wstaw wskazówki
      </Button>
      {note && (
        <p role={note.kind === "error" ? "alert" : "status"} className="text-sm text-muted-foreground">
          {note.text}
        </p>
      )}
    </div>
  );
}
