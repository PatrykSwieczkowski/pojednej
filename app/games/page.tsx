import type { Metadata } from "next";
import { DailyPage } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Gry: zgadnij grę po zrzucie ekranu",
  description: "Codzienna zagadka: zgadnij grę wideo po fragmencie rozgrywki. Sześć zrzutów, sześć prób.",
  alternates: { canonical: "/games" },
};

export default function GamesPage() {
  return <DailyPage mode="games" />;
}
