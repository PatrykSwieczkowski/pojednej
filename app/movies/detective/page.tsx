import type { Metadata } from "next";
import { DetectivePage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "Detektyw: zgadnij film po poszlakach";
const description =
  "Codzienna zagadka filmowa: wpisuj filmy, a każda próba pokaże, czy rok, gatunek, kraj, reżyser, obsada i zarobki zgadzają się z szukanym. Osiem prób.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/movies/detective" },
  openGraph: { ...openGraphBase, url: "/movies/detective", title, description },
};

export default function DetectiveRoute() {
  return <DetectivePage />;
}
