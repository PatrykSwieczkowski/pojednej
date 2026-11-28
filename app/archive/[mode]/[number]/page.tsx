import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArchiveGamePage, GameSkeleton } from "@/components/AppShell";
import { isMode, isPuzzleNumber } from "@/lib/modes";

export const metadata: Metadata = {
  title: "Zagadka z archiwum",
};

async function ArchiveGameRoute({ params }: { params: PageProps<"/archive/[mode]/[number]">["params"] }) {
  const { mode, number } = await params;
  if (!isMode(mode) || !isPuzzleNumber(number)) notFound();
  return <ArchiveGamePage mode={mode} number={Number(number)} />;
}

export default function ArchiveGameRoutePage(props: PageProps<"/archive/[mode]/[number]">) {
  return (
    <Suspense fallback={<GameSkeleton />}>
      <ArchiveGameRoute params={props.params} />
    </Suspense>
  );
}
