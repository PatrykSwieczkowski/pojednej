import { isMode } from "@/lib/modes";
import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "pojednej.com: archiwum codziennych zagadek, zgadnij film, grę albo piosenkę";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return [{ mode: "movies" }, { mode: "games" }, { mode: "music" }];
}

export default async function Image({ params }: { params: Promise<{ mode: string }> }) {
  const { mode } = await params;
  return renderOg(isMode(mode) ? mode : "movies");
}
