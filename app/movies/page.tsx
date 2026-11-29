import type { Metadata } from "next";
import { DailyPage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "Filmy: zgadnij film po jednym kadrze";
const description = "Codzienna gra: zgadnij film po kadrze. Sześć kadrów, sześć prób, nowy seans o północy.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/movies" },
  openGraph: { ...openGraphBase, url: "/movies", title, description },
};

export default function MoviesPage() {
  return <DailyPage mode="movies" />;
}
