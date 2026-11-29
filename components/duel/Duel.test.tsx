import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DuelMovie } from "@/lib/duel";
import { loadDuelBest, saveDuelBest } from "@/lib/storage";
import { Duel, NEXT_ROUND_MS } from "./Duel";

const movie = (id: number, year: number, rating: number): DuelMovie => ({
  id,
  title: `Film ${id}`,
  year,
  rating,
  poster: `https://image.tmdb.org/t/p/w300/${id}.jpg`,
});

const pool = [movie(1, 1980, 8), movie(2, 2000, 6), movie(3, 1990, 7), movie(4, 2010, 9)];

function sequence(values: number[]) {
  let index = 0;
  return () => values[index++ % values.length];
}

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe("Duel", () => {
  it("scores a right answer and moves on to a fresh pair", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Duel pool={pool} random={sequence([0.1, 0, 0.3, 0.1, 0, 0.9])} />);
    expect(screen.getByText("Który film jest starszy?")).toBeInTheDocument();
    expect(screen.getAllByText("?")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: /Film 1/ }));
    expect(screen.getByText("1980")).toBeInTheDocument();
    expect(screen.getByText("2000")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Dobrze!");
    expect(screen.getByText("Wynik").querySelector("b")).toHaveTextContent("1");
    await user.click(screen.getByRole("button", { name: /Film 2/ }));
    expect(screen.getByText("Wynik").querySelector("b")).toHaveTextContent("1");
    await act(async () => {
      vi.advanceTimersByTime(NEXT_ROUND_MS);
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getAllByText("?")).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Film 3/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Film 4/ })).toBeInTheDocument();
  });

  it("ends the game on a wrong answer, saves a record and starts again", async () => {
    saveDuelBest(0);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Duel pool={pool} random={sequence([0.9, 0, 0.3])} />);
    expect(screen.getByText("Który film ma wyższą ocenę widzów?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Film 1/ }));
    await act(async () => {
      vi.advanceTimersByTime(NEXT_ROUND_MS);
    });
    await user.click(screen.getByRole("button", { name: /Film 3/ }));
    expect(screen.getByRole("heading", { name: "Koniec gry" })).toBeInTheDocument();
    expect(screen.getByText(/To nowy rekord!/)).toBeInTheDocument();
    expect(loadDuelBest()).toBe(1);
    expect(screen.getByRole("button", { name: "Zagraj jeszcze raz" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Zagraj jeszcze raz" }));
    expect(screen.queryByRole("heading", { name: "Koniec gry" })).not.toBeInTheDocument();
    expect(screen.getByText("Rekord").querySelector("b")).toHaveTextContent("1");
  });

  it("does not claim a record when the score is lower", async () => {
    saveDuelBest(5);
    const user = userEvent.setup();
    render(<Duel pool={pool} random={sequence([0.1, 0, 0.3])} />);
    await user.click(screen.getByRole("button", { name: /Film 2/ }));
    expect(screen.getByRole("heading", { name: "Koniec gry" })).toBeInTheDocument();
    expect(screen.queryByText(/nowy rekord/)).not.toBeInTheDocument();
    expect(loadDuelBest()).toBe(5);
  });

  it("explains when there are no movies to compare", () => {
    render(<Duel pool={[]} />);
    expect(screen.getByText(/Nie udało się wczytać filmów/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Wróć na pulpit" })).toHaveAttribute("href", "/");
  });
});
