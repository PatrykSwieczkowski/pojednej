import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingRows } from "@/components/admin/AdminUi";
import { PuzzleEditor } from "@/components/admin/PuzzleEditor";
import { isMode } from "@/lib/modes";

async function Route({ params }: { params: PageProps<"/admin/puzzles/[mode]/[id]">["params"] }) {
  const { mode, id } = await params;
  if (!isMode(mode)) notFound();
  return <PuzzleEditor key={id} mode={mode} id={id} />;
}

export default function EditPuzzlePage(props: PageProps<"/admin/puzzles/[mode]/[id]">) {
  return (
    <Suspense fallback={<LoadingRows rows={6} />}>
      <Route params={props.params} />
    </Suspense>
  );
}
