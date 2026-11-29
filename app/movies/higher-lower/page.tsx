import type { Metadata } from "next";
import { Suspense } from "react";
import { DuelRoute } from "@/components/duel/DuelRoute";
import { openGraphBase } from "@/lib/site";

const title = "Wyżej czy niżej: filmy bez limitu";
const description =
  "Dwa filmy, jedno pytanie: który jest starszy, a który lepiej oceniany? Graj do pierwszej pomyłki i bij rekord.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/movies/higher-lower" },
  openGraph: { ...openGraphBase, url: "/movies/higher-lower", title, description },
};

export default function HigherLowerPage() {
  return (
    <Suspense>
      <DuelRoute />
    </Suspense>
  );
}
