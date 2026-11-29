import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingRows } from "@/components/admin/AdminUi";
import { PuzzleEditor } from "@/components/admin/PuzzleEditor";
import { isMode } from "@/lib/modes";

async function Route(props: PageProps<"/admin/puzzles/[mode]/new">) {
  const [{ mode }, query] = await Promise.all([props.params, props.searchParams]);
  if (!isMode(mode)) notFound();
  const date = typeof query.date === "string" ? query.date : undefined;
  return <PuzzleEditor key={date ?? ""} mode={mode} initialDate={date} />;
}

export default function NewPuzzlePage(props: PageProps<"/admin/puzzles/[mode]/new">) {
  return (
    <Suspense fallback={<LoadingRows rows={6} />}>
      <Route {...props} />
    </Suspense>
  );
}
