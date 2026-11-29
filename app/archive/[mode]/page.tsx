import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArchiveListPage } from "@/components/AppShell";
import { isMode, MODES } from "@/lib/modes";
import { openGraphBase } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/archive/[mode]">): Promise<Metadata> {
  const { mode } = await params;
  if (!isMode(mode)) return {};
  const title = `Archiwum: ${MODES[mode].label}`;
  const description =
    mode === "movies"
      ? "Zagraj w poprzednie zagadki filmowe pojednej.com i zgadnij film po kadrach."
      : "Zagraj w poprzednie zagadki z grami pojednej.com i zgadnij grę po zrzutach ekranu.";
  const url = `/archive/${mode}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...openGraphBase, url, title, description },
  };
}

export function generateStaticParams() {
  return [{ mode: "movies" }, { mode: "games" }, { mode: "music" }];
}

async function ArchiveRoute({ params }: { params: PageProps<"/archive/[mode]">["params"] }) {
  const { mode } = await params;
  if (!isMode(mode)) notFound();
  return <ArchiveListPage mode={mode} />;
}

export default function ArchivePage(props: PageProps<"/archive/[mode]">) {
  return (
    <Suspense>
      <ArchiveRoute params={props.params} />
    </Suspense>
  );
}
