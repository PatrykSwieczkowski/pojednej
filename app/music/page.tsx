import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DailyPage } from "@/components/AppShell";
import { isReleased } from "@/lib/modes";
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
  if (!isReleased("music")) redirect("/");
  return <DailyPage mode="music" />;
}
