import type { Metadata } from "next";
import { DuelPage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "Wyżej czy niżej: filmy bez limitu";
const description =
  "Dwa filmy, jedno z 15 pytań: który starszy, dłuższy, droższy albo lepiej oceniany? Graj do pierwszej pomyłki i wpisz się do top 10.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/movies/higher-lower" },
  openGraph: { ...openGraphBase, url: "/movies/higher-lower", title, description },
};

export default function HigherLowerPage() {
  return <DuelPage />;
}
