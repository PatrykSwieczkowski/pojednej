import { render, screen } from "@testing-library/react";
import { Suspense } from "react";
import { describe, expect, it, vi } from "vitest";
import NotFound from "../not-found";
import ArchiveGameRoutePage from "./[mode]/[number]/page";
import ArchivePage, { generateMetadata, generateStaticParams } from "./[mode]/page";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

vi.mock("@/components/AppShell", () => ({
  ArchiveListPage: ({ mode }: { mode: string }) => <p>archiwum {mode}</p>,
  ArchiveGamePage: ({ mode, number }: { mode: string; number: number }) => (
    <p>
      zagadka {mode} {number}
    </p>
  ),
}));

async function resolve(element: React.ReactElement) {
  const inner = (element.props as { children: React.ReactElement }).children;
  const Component = inner.type as (props: unknown) => Promise<React.ReactElement>;
  return Component(inner.props);
}

describe("archive routes", () => {
  it("describes each archive for search engines and link previews", async () => {
    const meta = (mode: string) => generateMetadata({ params: Promise.resolve({ mode }) } as never);
    const games = await meta("games");
    expect(games.title).toBe("Archiwum: Gry");
    expect(games.alternates?.canonical).toBe("/archive/games");
    expect(games.openGraph).toMatchObject({ url: "/archive/games", locale: "pl_PL", title: "Archiwum: Gry" });
    expect((await meta("movies")).description).toContain("Zgadnij film po jednym kadrze");
    expect((await meta("cast")).title).toBe("Archiwum: Obsada");
    expect(await meta("seriale")).toEqual({});
  });

  it("prerenders every mode", () => {
    expect(generateStaticParams()).toEqual([
      { mode: "movies" },
      { mode: "cast" },
      { mode: "plot" },
      { mode: "games" },
      { mode: "music" },
    ]);
  });

  it("renders the archive list for a valid mode", async () => {
    const page = ArchivePage({ params: Promise.resolve({ mode: "games" }) } as never);
    render(<Suspense>{await resolve(page)}</Suspense>);
    expect(screen.getByText("archiwum games")).toBeInTheDocument();
  });

  it("returns not found for an unknown mode", async () => {
    const page = ArchivePage({ params: Promise.resolve({ mode: "films" }) } as never);
    await expect(resolve(page)).rejects.toThrow("NOT_FOUND");
  });

  it("renders an archive puzzle and rejects bad numbers", async () => {
    const ok = ArchiveGameRoutePage({ params: Promise.resolve({ mode: "movies", number: "27" }) } as never);
    render(<>{await resolve(ok)}</>);
    expect(screen.getByText("zagadka movies 27")).toBeInTheDocument();
    for (const number of ["0", "abc", "07", "1.5"]) {
      const bad = ArchiveGameRoutePage({ params: Promise.resolve({ mode: "movies", number }) } as never);
      await expect(resolve(bad)).rejects.toThrow("NOT_FOUND");
    }
  });

  it("shows a Polish not found page", () => {
    render(<NotFound />);
    expect(screen.getByRole("heading", { name: "Nie ma takiego seansu" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dzisiejsze zagadki" })).toHaveAttribute("href", "/");
  });
});
