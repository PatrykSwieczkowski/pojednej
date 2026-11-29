import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, puzzleNumber, warsawDate } from "@/lib/date";
import { emptyStats } from "@/lib/game";
import { saveGame, saveStats } from "@/lib/storage";
import { StatsModal } from "../modals/StatsModal";
import { ArchiveList } from "./ArchiveList";

const archive = vi.hoisted(() => ({ rows: undefined as unknown }));

vi.mock("convex/react", () => ({
  useQuery: () => archive.rows,
}));

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

vi.mock("@/convex/_generated/api", () => ({ api: { game: { archive: "game:archive" } } }));

const today = warsawDate();
const yesterday = addDays(today, -1);
const older = addDays(today, -2);
const oldest = addDays(today, -3);

beforeEach(() => {
  archive.rows = undefined;
});

describe("ArchiveList", () => {
  it("picks a random puzzle that was never played", async () => {
    archive.rows = [today, yesterday, older].map((date) => ({ date, number: puzzleNumber(date) }));
    saveGame("music", yesterday, { attempts: [{ kind: "skip" }], recorded: false });
    render(<ArchiveList mode="music" />);
    await userEvent.click(screen.getByRole("button", { name: "Losuj nierozegraną (1)" }));
    expect(router.push).toHaveBeenCalledWith(`/archive/music/${puzzleNumber(older)}`);
  });

  it("shows a loading and an empty state", () => {
    const { rerender } = render(<ArchiveList mode="movies" />);
    expect(screen.getByRole("status")).toHaveTextContent("Wczytuję archiwum");
    archive.rows = [];
    rerender(<ArchiveList mode="movies" />);
    expect(screen.getByText(/Archiwum jest jeszcze puste/)).toBeInTheDocument();
  });

  it("lists puzzles with their status and links today to the daily page", () => {
    archive.rows = [today, yesterday, older, oldest].map((date) => ({ date, number: puzzleNumber(date) }));
    saveGame("games", yesterday, {
      attempts: [{ kind: "skip" }, { kind: "correct", titleId: "a", label: "A" }],
      recorded: true,
    });
    saveGame("games", older, { attempts: Array(6).fill({ kind: "skip" }), recorded: true }, true);
    saveGame("games", oldest, { attempts: [{ kind: "skip" }], recorded: false }, true);
    render(<ArchiveList mode="games" />);
    expect(screen.getByRole("heading", { name: "Archiwum: Gry" })).toBeInTheDocument();
    const links = screen.getAllByRole("link");
    expect(links[0]).toHaveAttribute("href", "/games");
    expect(links[0]).toHaveTextContent("Dzisiejsza zagadka");
    expect(links[1]).toHaveAttribute("href", `/archive/games/${puzzleNumber(yesterday)}`);
    expect(links[1]).toHaveTextContent("Wygrana w 2. próbie");
    expect(links[2]).toHaveTextContent("Przegrana");
    expect(links[3]).toHaveTextContent("W trakcie");
  });

  it("marks puzzles that were never played", () => {
    archive.rows = [{ date: older, number: puzzleNumber(older) }];
    render(<ArchiveList mode="movies" />);
    expect(screen.getByRole("link")).toHaveTextContent("Do rozegrania");
  });
});

describe("StatsModal", () => {
  it("explains the empty distribution", () => {
    render(<StatsModal mode="games" open onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Statystyki: Gry" })).toBeInTheDocument();
    expect(screen.getByText("Wygraj pierwszą sesję, a tu pojawi się rozkład prób.")).toBeInTheDocument();
  });

  it("shows figures and highlights today's winning attempt", async () => {
    const number = puzzleNumber(today);
    saveStats("movies", {
      ...emptyStats(),
      played: 4,
      won: 3,
      currentStreak: 2,
      maxStreak: 3,
      distribution: [0, 2, 1, 0, 0, 0],
      lastPlayedNumber: number,
      lastWonNumber: number,
    });
    saveGame("movies", today, {
      attempts: [{ kind: "skip" }, { kind: "correct", titleId: "a", label: "A" }],
      recorded: true,
    });
    const onClose = vi.fn();
    render(<StatsModal mode="movies" open onClose={onClose} />);
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("Najdłuższa seria").nextSibling).toHaveTextContent("3");
    expect(screen.getByText("Seria").nextSibling).toHaveTextContent("2");
    const rows = screen.getByRole("list", { name: "Rozkład wygranych według numeru próby" }).children;
    expect(rows).toHaveLength(6);
    expect(rows[1]).toHaveAttribute("title", "Próba 2: 2");
    expect(rows[1].querySelector(".bg-accent")).not.toBeNull();
    expect(rows[2].querySelector(".bg-accent")).toBeNull();
    expect(screen.getByText("Przegrane:")).toHaveTextContent("Przegrane: 1");
    await userEvent.click(screen.getByRole("button", { name: "Zamknij" }));
    expect(onClose).toHaveBeenCalled();
  });
});
