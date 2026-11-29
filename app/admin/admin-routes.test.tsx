import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AdminRootLayout, { metadata } from "./layout";
import LoginPage from "./login/page";
import PanelLayout from "./(panel)/layout";
import AdminHome from "./(panel)/page";
import PuzzlesPage, { generateStaticParams as puzzleParams } from "./(panel)/puzzles/[mode]/page";
import NewPuzzlePage from "./(panel)/puzzles/[mode]/new/page";
import EditPuzzlePage from "./(panel)/puzzles/[mode]/[id]/page";
import AdminTitlesPage, { generateStaticParams as titleParams } from "./(panel)/titles/[mode]/page";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

vi.mock("@/components/admin/AdminLayout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div data-testid="admin">{children}</div>,
}));
vi.mock("@/components/admin/Dashboard", () => ({ Dashboard: () => <p>pulpit</p> }));
vi.mock("@/components/admin/LoginForm", () => ({ LoginForm: () => <p>formularz</p> }));
vi.mock("@/components/admin/PuzzleList", () => ({ PuzzleList: ({ mode }: { mode: string }) => <p>lista {mode}</p> }));
vi.mock("@/components/admin/TitlesPage", () => ({ TitlesPage: ({ mode }: { mode: string }) => <p>tytuły {mode}</p> }));
vi.mock("@/components/admin/PuzzleEditor", () => ({
  PuzzleEditor: ({ mode, id, initialDate }: { mode: string; id?: string; initialDate?: string }) => (
    <p>
      edytor {mode} {id ?? "nowa"} {initialDate ?? "bez daty"}
    </p>
  ),
}));

async function inner(element: React.ReactElement) {
  const child = (element.props as { children: React.ReactElement }).children;
  return (child.type as (props: unknown) => Promise<React.ReactElement>)(child.props);
}

const params = <T,>(value: T) => ({ params: Promise.resolve(value), searchParams: Promise.resolve({}) }) as never;

describe("admin routes", () => {
  it("hides the panel from search engines and renders the shells", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    render(
      <AdminRootLayout>
        <PanelLayout>
          <AdminHome />
        </PanelLayout>
      </AdminRootLayout>,
    );
    expect(screen.getByTestId("admin")).toHaveTextContent("pulpit");
    render(<LoginPage />);
    expect(screen.getByText("formularz")).toBeInTheDocument();
  });

  it("renders lists for valid modes and rejects others", async () => {
    expect(puzzleParams().map((entry) => entry.mode)).toEqual(["movies", "cast", "plot", "games", "music"]);
    expect(titleParams().map((entry) => entry.mode)).toEqual(["movies", "games", "music"]);
    render(await inner(PuzzlesPage(params({ mode: "games" }))));
    expect(screen.getByText("lista games")).toBeInTheDocument();
    render(await inner(AdminTitlesPage(params({ mode: "movies" }))));
    expect(screen.getByText("tytuły movies")).toBeInTheDocument();
    await expect(inner(PuzzlesPage(params({ mode: "seriale" })))).rejects.toThrow("NOT_FOUND");
    await expect(inner(AdminTitlesPage(params({ mode: "seriale" })))).rejects.toThrow("NOT_FOUND");
  });

  it("opens the editor for new and existing puzzles", async () => {
    const withDate = {
      params: Promise.resolve({ mode: "movies" }),
      searchParams: Promise.resolve({ date: "2026-12-24" }),
    };
    render(await inner(NewPuzzlePage(withDate as never)));
    expect(screen.getByText("edytor movies nowa 2026-12-24")).toBeInTheDocument();
    render(await inner(NewPuzzlePage(params({ mode: "games" }))));
    expect(screen.getByText("edytor games nowa bez daty")).toBeInTheDocument();
    render(await inner(EditPuzzlePage(params({ mode: "games", id: "abc" }))));
    expect(screen.getByText("edytor games abc bez daty")).toBeInTheDocument();
    await expect(inner(NewPuzzlePage(params({ mode: "x" })))).rejects.toThrow("NOT_FOUND");
    await expect(inner(EditPuzzlePage(params({ mode: "x", id: "abc" })))).rejects.toThrow("NOT_FOUND");
  });
});
