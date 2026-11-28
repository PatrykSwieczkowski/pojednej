import type { Metadata } from "next";
import { HomePage } from "@/components/AppShell";
import { openGraphBase } from "@/lib/site";

const title = "pojednej.com: zgadnij film albo grę po jednym kadrze";
const description =
  "Dwie codzienne zagadki: zgadnij film po kadrze i grę po zrzucie ekranu. Sześć kadrów, sześć prób, nowe zagadki o północy.";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { ...openGraphBase, url: "/", title, description },
};

export default function Home() {
  return <HomePage />;
}
