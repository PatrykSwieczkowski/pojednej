import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArchiveListPage } from "@/components/AppShell";
import { isMode } from "@/lib/modes";

export const metadata: Metadata = {
  title: "Archiwum zagadek",
  description: "Zagraj w poprzednie zagadki pojednej.com: filmy po kadrach i gry po zrzutach ekranu.",
};

export function generateStaticParams() {
  return [{ mode: "movies" }, { mode: "games" }];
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
