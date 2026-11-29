import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArchiveListPage } from "@/components/AppShell";
import { ALL_MODES, isMode, MODES } from "@/lib/modes";
import { openGraphBase } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/archive/[mode]">): Promise<Metadata> {
  const { mode } = await params;
  if (!isMode(mode)) return {};
  const title = `Archiwum: ${MODES[mode].label}`;
  const description = `Zagraj w poprzednie zagadki pojednej.com. ${MODES[mode].tagline}.`;
  const url = `/archive/${mode}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...openGraphBase, url, title, description },
  };
}

export function generateStaticParams() {
  return ALL_MODES.map((mode) => ({ mode }));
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
