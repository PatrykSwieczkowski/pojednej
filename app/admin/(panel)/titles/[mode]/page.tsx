import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingRows } from "@/components/admin/AdminUi";
import { TitlesPage } from "@/components/admin/TitlesPage";
import { isTitleMode } from "@/lib/modes";

export function generateStaticParams() {
  return [{ mode: "movies" }, { mode: "games" }, { mode: "music" }];
}

async function Route({ params }: { params: PageProps<"/admin/titles/[mode]">["params"] }) {
  const { mode } = await params;
  if (!isTitleMode(mode)) notFound();
  return <TitlesPage mode={mode} />;
}

export default function AdminTitlesPage(props: PageProps<"/admin/titles/[mode]">) {
  return (
    <Suspense fallback={<LoadingRows />}>
      <Route params={props.params} />
    </Suspense>
  );
}
