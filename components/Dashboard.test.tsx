import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { puzzleNumber, warsawDate } from "@/lib/date";
import { emptyStats } from "@/lib/game";
import { saveGame, saveStats } from "@/lib/storage";
import { Dashboard } from "./Dashboard";

afterEach(() => window.localStorage.clear());

describe("Dashboard", () => {
  it("invites to all of today's puzzles", () => {
    render(<Dashboard />);
    const number = puzzleNumber(warsawDate());
    expect(screen.getByRole("heading", { name: "Filmy" })).toBeInTheDocument();
    expect(screen.getByText(`Seans #${number}`, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(`Sesja #${number}`, { exact: false })).toBeInTheDocument();
    expect(screen.getAllByText("Dzisiejsza zagadka czeka")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Zagraj: Muzyka" })).toHaveAttribute("href", "/music");
    expect(screen.getByRole("link", { name: "Zagraj: Filmy" })).toHaveAttribute("href", "/movies");
    expect(screen.getByRole("link", { name: "Zagraj: Gry" })).toHaveAttribute("href", "/games");
    expect(screen.getByRole("link", { name: "Archiwum: Gry" })).toHaveAttribute("href", "/archive/games");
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
