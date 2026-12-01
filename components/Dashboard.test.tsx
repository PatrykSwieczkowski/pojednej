import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { puzzleNumber, warsawDate } from "@/lib/date";
import { emptyStats } from "@/lib/game";
import { saveGame, saveStats } from "@/lib/storage";
import { Dashboard } from "./Dashboard";

const convex = vi.hoisted(() => ({ available: ["movies", "cast", "plot", "games"] as string[] | undefined }));

vi.mock("convex/react", () => ({ useQuery: () => convex.available }));
vi.mock("@/convex/_generated/api", () => ({ api: { game: { available: "game:available" } } }));

afterEach(() => {
  window.localStorage.clear();
  convex.available = ["movies", "cast", "plot", "games"];
});

describe("Dashboard", () => {
  it("invites to all of today's puzzles", () => {
    render(<Dashboard />);
    const number = puzzleNumber(warsawDate());
    expect(screen.getByRole("heading", { name: "Filmy" })).toBeInTheDocument();
    expect(screen.getByText(`Seans #${number}`, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(`Sesja #${number}`, { exact: false })).toBeInTheDocument();
    expect(screen.getAllByText("Dzisiejsza zagadka czeka")).toHaveLength(2);
    expect(screen.queryByRole("article", { name: /Muzyka/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Zagraj: Filmy" })).toHaveAttribute("href", "/movies");
    expect(screen.getByRole("link", { name: "Zagraj: Gry" })).toHaveAttribute("href", "/games");
    expect(screen.getByRole("link", { name: "Archiwum: Gry" })).toHaveAttribute("href", "/archive/games");
    expect(screen.getByRole("link", { name: "Graj" })).toHaveAttribute("href", "/movies/higher-lower");
    expect(
      screen
        .getAllByRole("article")
        .slice(0, 3)
        .map((article) => article.getAttribute("data-mode")),
    ).toEqual(["movies", "games", "duel"]);
    expect(screen.getByRole("timer")).toHaveTextContent(/^\d{2}:\d{2}:\d{2}$/);
  });

  it("shows today's progress, results and streaks", () => {
    const date = warsawDate();
    const number = puzzleNumber(date);
    saveGame("movies", date, {
      attempts: [{ kind: "skip" }, { kind: "correct", titleId: "a", label: "Matrix (1999)" }],
      recorded: true,
    });
    saveStats("movies", { ...emptyStats(), currentStreak: 1, lastWonNumber: number });
    saveGame("games", date, { attempts: [{ kind: "skip" }], recorded: false });
    saveStats("games", { ...emptyStats(), currentStreak: 4, lastWonNumber: number - 1 });
    const { unmount } = render(<Dashboard />);
    expect(screen.getByText("Trafione w 2. próbie")).toBeInTheDocument();
    expect(screen.getByText("Seria: 1 dzień")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Zobacz wynik: Filmy" })).toBeInTheDocument();
    expect(screen.getByText("W trakcie, wykorzystane próby: 1 z 6")).toBeInTheDocument();
    expect(screen.getByText("Seria: 4 dni")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Graj dalej: Gry" })).toBeInTheDocument();
    unmount();
    saveGame("games", date, { attempts: Array.from({ length: 6 }, () => ({ kind: "skip" as const })), recorded: true });
    render(<Dashboard />);
    expect(screen.getByText("Tym razem się nie udało")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Zobacz wynik: Gry" })).toBeInTheDocument();
  });
});

describe("DashboardSkeleton", () => {
  it("renders both modes without today's details", async () => {
    const { DashboardSkeleton } = await import("./Dashboard");
    render(<DashboardSkeleton />);
    expect(screen.getByRole("link", { name: "Zagraj: Filmy" })).toBeInTheDocument();
    expect(screen.queryByText(/Seans #/)).not.toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("--:--:--");
  });
});

describe("mini games", () => {
  it("always lists the movie mini games and marks the ones without a puzzle today as coming soon", () => {
    const date = warsawDate();
    saveGame("cast", date, { attempts: [{ kind: "correct", titleId: "a", label: "A" }], recorded: true });
    const { unmount } = render(<Dashboard />);
    const minis = screen.getByRole("region", { name: "Więcej gier z filmami" });
    expect(minis).toHaveTextContent("Trafione w 1. próbie");
    expect(screen.getByRole("link", { name: "Zobacz wynik: Obsada" })).toHaveAttribute("href", "/movies/cast");
    expect(screen.getByRole("link", { name: "Zagraj: Fabuła" })).toHaveAttribute("href", "/movies/plot");
    unmount();
    convex.available = ["movies", "games"];
    const second = render(<Dashboard />);
    expect(screen.getByRole("link", { name: "Zobacz wynik: Obsada" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Fabuła/ })).not.toBeInTheDocument();
    expect(screen.getAllByText("Nowa zagadka już wkrótce")).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "Graj" })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Zagraj: Detektyw" })).toHaveAttribute("href", "/movies/detective");
    expect(screen.getByRole("link", { name: "Zagraj: Siatka" })).toHaveAttribute("href", "/movies/grid");
    second.unmount();
    window.localStorage.clear();
    convex.available = undefined;
    render(<Dashboard />);
    expect(screen.queryByRole("link", { name: /Obsada|Fabuła/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Nowa zagadka już wkrótce")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Fabuła" })).toBeInTheDocument();
  });
});

describe("DaySummary", () => {
  it("sums up the day and copies all results once every puzzle is finished", async () => {
    const { default: userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const date = warsawDate();
    const number = puzzleNumber(date);
    saveGame("movies", date, { attempts: [{ kind: "correct", titleId: "a", label: "A" }], recorded: true });
    saveGame("games", date, { attempts: [{ kind: "skip" }], recorded: false });
    const { unmount } = render(<Dashboard />);
    expect(screen.queryByRole("region", { name: "Podsumowanie dnia" })).not.toBeInTheDocument();
    unmount();
    saveGame("games", date, { attempts: Array.from({ length: 6 }, () => ({ kind: "skip" as const })), recorded: true });
    saveGame("music", date, {
      attempts: [
        { kind: "wrong", titleId: "b", label: "B" },
        { kind: "correct", titleId: "c", label: "C" },
      ],
      recorded: true,
    });
    render(<Dashboard />);
    expect(screen.getByRole("region", { name: "Podsumowanie dnia" })).toHaveTextContent("Trafione: 1 z 2");
    await user.click(screen.getByRole("button", { name: "Kopiuj wszystkie wyniki" }));
    expect(writeText).toHaveBeenCalledWith(`pojednej.com #${number}\n🎬 🟩 ⬛ ⬛ ⬛ ⬛ ⬛\n🎮 ⬜ ⬜ ⬜ ⬜ ⬜ ⬜`);
    expect(screen.getByRole("button", { name: "Skopiowano" })).toBeInTheDocument();
  });
});
