import type { Metadata } from "next";
import { GridPage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "Filmowa siatka: 9 kratek, 9 filmów";
const description =
  "Codzienna siatka 3 na 3: w każdą kratkę wpisz film, który pasuje do aktora lub reżysera z wiersza i cechy z kolumny. Im rzadszy wybór, tym lepiej.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/movies/grid" },
  openGraph: { ...openGraphBase, url: "/movies/grid", title, description },
};

export default function GridRoute() {
  return <GridPage />;
}
