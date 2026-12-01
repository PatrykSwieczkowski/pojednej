import type { Metadata } from "next";
import { GridPage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "Filmowa siatka";
const description =
  "Codzienna filmowa siatka: w każdą kratkę wpisz film pasujący do wskazanych kategorii. Im rzadszy wybór, tym lepiej.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/movies/grid" },
  openGraph: { ...openGraphBase, url: "/movies/grid", title, description },
};

export default function GridRoute() {
  return <GridPage />;
}
