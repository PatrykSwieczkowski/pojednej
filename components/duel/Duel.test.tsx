import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QUESTIONS, isCorrect, type DuelMovie, type DuelQuestion } from "@/lib/duel";
import { loadDuelBest, saveDuelBest } from "@/lib/storage";
import { Duel, NEXT_ROUND_MS } from "./Duel";

const movie = (id: number, year: number, rating: number, votes: number): DuelMovie => ({
  id,
  title: `Film ${id}`,
  year,
  rating,
  votes,
  poster: `https://image.tmdb.org/t/p/w300/${id}.jpg`,
});

const pool = [movie(1, 1980, 8, 900), movie(2, 2000, 6, 500), movie(3, 1990, 7, 700), movie(4, 2010, 9, 300)];

function currentRound() {
  const text = screen.getByText(/^Który film/).textContent;
  const question = (Object.keys(QUESTIONS) as DuelQuestion[]).find((key) => QUESTIONS[key].text === text)!;
  const names = screen
    .getAllByRole("button", { name: /^Film \d/ })
    .map((button) => button.getAttribute("aria-label") ?? "");
  const shown = pool.filter((item) => names.some((name) => name.startsWith(item.title)));
  const [a, b] = shown;
  const right = isCorrect(question, a, b) ? a : b;
  return { right, wrong: right === a ? b : a };
}

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe("Duel", () => {
  it("scores a right answer and moves on to a fresh pair with another question", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Duel pool={pool} />);
    expect(screen.getAllByText("?")).toHaveLength(2);
    for (const poster of document.querySelectorAll(".duel-poster img"))
      expect(poster).toHaveAttribute("draggable", "false");
    const first = screen.getByText(/^Który film/).textContent;
    const { right, wrong } = currentRound();
    await user.click(screen.getByRole("button", { name: new RegExp(right.title) }));
    expect(screen.getByRole("status")).toHaveTextContent("Dobrze!");
    expect(screen.getByText("Wynik").querySelector("b")).toHaveTextContent("1");
    await user.click(screen.getByRole("button", { name: new RegExp(wrong.title) }));
    expect(screen.getByText("Wynik").querySelector("b")).toHaveTextContent("1");
    await act(async () => {
      vi.advanceTimersByTime(NEXT_ROUND_MS);
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getAllByText("?")).toHaveLength(2);
    expect(screen.getByText(/^Który film/).textContent).not.toBe(first);
  });

  it("ends the game on a wrong answer, saves a record and starts again", async () => {
    saveDuelBest(0);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Duel pool={pool} />);
    await user.click(screen.getByRole("button", { name: new RegExp(currentRound().right.title) }));
    await act(async () => {
      vi.advanceTimersByTime(NEXT_ROUND_MS);
    });
    await user.click(screen.getByRole("button", { name: new RegExp(currentRound().wrong.title) }));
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
    render(<Duel pool={pool} />);
    await user.click(screen.getByRole("button", { name: new RegExp(currentRound().wrong.title) }));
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
