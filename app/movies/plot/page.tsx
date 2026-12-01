import type { Metadata } from "next";
import { DailyPage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "Fabuła: zgadnij film po opisie";
const description =
  "Codzienna gra: zgadnij film po fabule. Siedem wskazówek od ogółu do szczegółu, dwie na start, sześć prób.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/movies/plot" },
  openGraph: { ...openGraphBase, url: "/movies/plot", title, description },
};

export default function PlotPage() {
  return <DailyPage mode="plot" />;
}
