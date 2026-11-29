import type { Metadata } from "next";
import { HomePage } from "@/components/AppShell";
import { openGraphBase, structuredData } from "@/lib/site";

const title = "pojednej.com: zgadnij film, grę i piosenkę";
const description =
  "Trzy codzienne zagadki: zgadnij film po kadrze, grę po zrzucie ekranu i piosenkę po tekście. Sześć prób, nowe zagadki o północy.";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { ...openGraphBase, url: "/", title, description },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(description)) }}
      />
      <HomePage />
    </>
  );
}
