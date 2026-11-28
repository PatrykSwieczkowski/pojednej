import type { Metadata } from "next";
import { DailyPage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "Muzyka: zgadnij piosenkę po tekście";
const description = "Codzienna zagadka: zgadnij piosenkę po kolejnych linijkach tekstu. Sześć linijek, sześć prób.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/music" },
  openGraph: { ...openGraphBase, url: "/music", title, description },
};

export default function MusicPage() {
  return <DailyPage mode="music" />;
}
