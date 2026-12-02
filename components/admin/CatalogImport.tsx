"use client";

import { DownloadCloud } from "lucide-react";
import { useState } from "react";
import { importCatalog } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { CATALOG, catalogSteps, type CatalogMode } from "@/lib/admin/catalog";

export function CatalogImport({
  mode,
  onDone,
  onError,
}: {
  mode: CatalogMode;
  onDone: (text: string) => void;
  onError: (text: string) => void;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const { source, target } = CATALOG[mode];
  const steps = catalogSteps(mode);

  const start = async () => {
    let added = 0;
    let updated = 0;
    let skipped = 0;
    for (let step = 0; step < steps; step++) {
      setProgress(step);
      const result = await importCatalog(mode, step);
      if (!result.ok) {
        setProgress(null);
        onError(`${result.error} Dodano dotąd ${added} tytułów.`);
        return;
      }
      added += result.data.added;
      updated += result.data.updated ?? 0;
      skipped += result.data.skipped;
      if (result.data.done) break;
    }
    setProgress(null);
    onDone(`Pobrano z ${source}: dodano ${added}, zaktualizowano ${updated}, pomini\u0119to ${skipped}.`);
  };

  const busy = progress !== null;
  return (
    <Button
      variant="outline"
      disabled={busy}
      onClick={() => void start()}
      title={`Dodaje do ${target} najpopularniejszych tytułów z ${source}, pomija te, które już są.`}
    >
      <DownloadCloud />
      {busy ? `Pobieram ${Math.round((progress / steps) * 100)}%` : `Uzupełnij z ${source}`}
    </Button>
  );
}
