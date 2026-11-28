import type { Metadata } from "next";
import { DailyPage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "Gry: zgadnij grę po zrzucie ekranu";
const description = "Codzienna zagadka: zgadnij grę wideo po fragmencie rozgrywki. Sześć zrzutów, sześć prób.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/games" },
  openGraph: { ...openGraphBase, url: "/games", title, description },
};

export default function GamesPage() {
  return <DailyPage mode="games" />;
}
