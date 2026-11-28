import type { Metadata } from "next";
import { DailyPage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "pojednej.com: zgadnij film po jednym kadrze";
const description = "Codzienna gra: zgadnij film po kadrze. Sześć kadrów, sześć prób, nowy seans o północy.";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { ...openGraphBase, url: "/", title, description },
};

export default function Home() {
  return <DailyPage mode="movies" />;
}
