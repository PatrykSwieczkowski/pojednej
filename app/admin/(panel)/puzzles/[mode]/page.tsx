import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingRows } from "@/components/admin/AdminUi";
import { PuzzleList } from "@/components/admin/PuzzleList";
import { isMode } from "@/lib/modes";

export function generateStaticParams() {
  return [{ mode: "movies" }, { mode: "games" }, { mode: "music" }];
}

async function Route({ params }: { params: PageProps<"/admin/puzzles/[mode]">["params"] }) {
  const { mode } = await params;
  if (!isMode(mode)) notFound();
  return <PuzzleList mode={mode} />;
}

export default function PuzzlesPage(props: PageProps<"/admin/puzzles/[mode]">) {
  return (
    <Suspense fallback={<LoadingRows />}>
      <Route params={props.params} />
    </Suspense>
  );
}
