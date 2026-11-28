import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArchiveGamePage, GameSkeleton } from "@/components/AppShell";
import { isMode } from "@/lib/modes";

export const metadata: Metadata = {
  title: "Zagadka z archiwum",
};

async function ArchiveGameRoute({ params }: { params: PageProps<"/archive/[mode]/[number]">["params"] }) {
  const { mode, number } = await params;
  const parsed = Number(number);
  if (!isMode(mode) || !Number.isInteger(parsed) || parsed < 1 || String(parsed) !== number) notFound();
  return <ArchiveGamePage mode={mode} number={parsed} />;
}

export default function ArchiveGameRoutePage(props: PageProps<"/archive/[mode]/[number]">) {
  return (
    <Suspense fallback={<GameSkeleton />}>
      <ArchiveGameRoute params={props.params} />
    </Suspense>
  );
}
