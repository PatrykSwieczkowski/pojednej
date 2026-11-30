import type { Metadata } from "next";
import { DailyPage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "Obsada: zgadnij film po aktorach";
const description =
  "Codzienna gra: zgadnij film po obsadzie. Osiem nazwisk od epizodów do gwiazdy, trzy na start, sześć prób.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/movies/cast" },
  openGraph: { ...openGraphBase, url: "/movies/cast", title, description },
};

export default function CastPage() {
  return <DailyPage mode="cast" />;
}
