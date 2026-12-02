import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadDuelBest, saveDuelBest } from "@/lib/storage";
import { Duel, NEXT_ROUND_MS } from "./Duel";

const actions = vi.hoisted(() => ({ startDuel: vi.fn(), answerDuel: vi.fn(), saveDuelName: vi.fn() }));
const board = vi.hoisted(() => ({ rows: undefined as { id: string; name: string; score: number }[] | undefined }));

vi.mock("@/app/movies/higher-lower/actions", () => actions);
vi.mock("convex/react", () => ({ useQuery: () => board.rows }));
vi.mock("@/convex/_generated/api", () => ({ api: { duel: { leaderboard: "duel:leaderboard" } } }));

const movie = (id: number) => ({ id, title: `Film ${id}`, poster: `https://image.tmdb.org/t/p/w780/${id}.jpg` });
const round = (a: number, b: number, question = "Który film jest starszy?") => ({
  question,
  pair: [movie(a), movie(b)],
});

beforeEach(() => {
  actions.startDuel.mockResolvedValue({ ok: true, data: { runId: "run1", round: round(1, 2) } });
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
  board.rows = undefined;
  for (const action of Object.values(actions)) action.mockReset();
});

describe("Duel", () => {
  it("asks the server, shows the values and moves on to the next pair", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    actions.answerDuel.mockResolvedValue({
      ok: true,
      data: {
        correct: true,
        values: ["1980", "1990"],
        score: 1,
        next: round(3, 4, "Który film jest starszy?"),
        ranked: false,
      },
    });
    render(<Duel />);
    expect(screen.getByRole("status")).toHaveTextContent("Losuję filmy");
    await screen.findByText("Który film jest starszy?");
    expect(screen.getAllByText("?")).toHaveLength(2);
    for (const poster of document.querySelectorAll(".duel-poster img"))
      expect(poster).toHaveAttribute("draggable", "false");
    await user.click(screen.getByRole("button", { name: "Film 1" }));
    expect(actions.answerDuel).toHaveBeenCalledWith("run1", 0);
    expect(screen.getByText("1980")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Dobrze!");
    expect(screen.getByText("Wynik").querySelector("b")).toHaveTextContent("1");
    await user.click(screen.getByRole("button", { name: "Film 2" }));
    expect(actions.answerDuel).toHaveBeenCalledTimes(1);
    await act(async () => {
      vi.advanceTimersByTime(NEXT_ROUND_MS);
    });
    expect(screen.getByText("Który film jest starszy?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Film 3" })).toBeInTheDocument();
  });

  it("switches between live action and animated movies with their own records", async () => {
    const user = userEvent.setup();
    saveDuelBest(7);
    saveDuelBest(2, "animated");
    render(<Duel />);
    await screen.findByText("Który film jest starszy?");
    expect(actions.startDuel).toHaveBeenLastCalledWith("live");
    expect(screen.getByRole("radio", { name: "Aktorskie" })).toBeChecked();
    expect(screen.getByText("Rekord").querySelector("b")).toHaveTextContent("7");
    await user.click(screen.getByRole("radio", { name: "Animowane" }));
    await waitFor(() => expect(actions.startDuel).toHaveBeenLastCalledWith("animated"));
    expect(screen.getByRole("radio", { name: "Animowane" })).toBeChecked();
    expect(await screen.findByText("Który film jest starszy?")).toBeInTheDocument();
    expect(screen.getByText("Rekord").querySelector("b")).toHaveTextContent("2");
    await user.click(screen.getByRole("radio", { name: "Animowane" }));
    expect(actions.startDuel).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole("button", { name: "Ranking" }));
    expect(screen.getByRole("dialog", { name: "Najlepsi gracze: animowane" })).toBeInTheDocument();
  });

  it("remembers the chosen kind for the next visit", async () => {
    localStorage.setItem("pojednej:v1:duel-kind", JSON.stringify({ kind: "animated" }));
    render(<Duel />);
    await screen.findByText("Który film jest starszy?");
    expect(actions.startDuel).toHaveBeenLastCalledWith("animated");
  });

  it("ends the game, saves the nick for a top 10 score and opens the ranking", async () => {
    saveDuelBest(0);
    board.rows = [{ id: "score1", name: "Ola", score: 3 }];
    const user = userEvent.setup();
    actions.answerDuel.mockResolvedValue({
      ok: true,
      data: { correct: false, values: ["2000", "1990"], score: 3, next: null, ranked: true },
    });
    actions.saveDuelName
      .mockResolvedValueOnce({ ok: false, error: "Wybierz inny nick." })
      .mockResolvedValueOnce({ ok: true, data: "score1" });
    render(<Duel />);
    await user.click(await screen.findByRole("button", { name: "Film 1" }));
    expect(screen.getByRole("heading", { name: "Koniec gry" })).toBeInTheDocument();
    expect(screen.getByText(/To nowy rekord!/)).toBeInTheDocument();
    expect(loadDuelBest()).toBe(3);
    const input = screen.getByLabelText(/Jesteś w top 10/);
    await user.type(input, "brzydko");
    await user.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Wybierz inny nick.");
    await user.clear(input);
    await user.type(input, "Ola");
    await user.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(actions.saveDuelName).toHaveBeenLastCalledWith("run1", "Ola");
    expect(await screen.findByText("Twój nick jest w rankingu.")).toBeInTheDocument();
    const dialog = screen.getByRole("dialog", { name: "Najlepsi gracze: aktorskie" });
    expect(dialog.querySelector(".is-you")).toHaveTextContent("Ola");
    await user.click(screen.getByRole("button", { name: "Zagraj jeszcze raz" }));
    await waitFor(() => expect(actions.startDuel).toHaveBeenCalledTimes(2));
  });

  it("shows the ranking from the header, including the empty and loading states", async () => {
    const user = userEvent.setup();
    const view = render(<Duel />);
    await screen.findByText("Który film jest starszy?");
    await user.click(screen.getByRole("button", { name: "Ranking" }));
    expect(screen.getByText("Wczytuję ranking")).toBeInTheDocument();
    board.rows = [];
    view.rerender(<Duel />);
    expect(screen.getByText(/Ranking jest pusty/)).toBeInTheDocument();
  });

  it("does not ask for a nick when the score stays outside the top 10", async () => {
    saveDuelBest(9);
    const user = userEvent.setup();
    actions.answerDuel.mockResolvedValue({
      ok: true,
      data: { correct: false, values: ["2000", "1990"], score: 0, next: null, ranked: false },
    });
    render(<Duel />);
    await user.click(await screen.findByRole("button", { name: "Film 2" }));
    expect(screen.queryByLabelText(/Jesteś w top 10/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zagraj jeszcze raz" })).toHaveFocus();
    expect(loadDuelBest()).toBe(9);
  });

  it("explains server errors and lets the player try again", async () => {
    const user = userEvent.setup();
    actions.startDuel
      .mockResolvedValueOnce({ ok: false, error: "Nie udało się wczytać filmów." })
      .mockResolvedValueOnce({ ok: true, data: { runId: "run2", round: round(1, 2) } });
    actions.answerDuel.mockResolvedValue({ ok: false, error: "Ta gra już się skończyła. Zacznij nową." });
    render(<Duel />);
    expect(await screen.findByText("Nie udało się wczytać filmów.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await user.click(await screen.findByRole("button", { name: "Film 1" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Ta gra już się skończyła");
    await user.click(screen.getByRole("button", { name: "Zacznij nową grę" }));
    await waitFor(() => expect(actions.startDuel).toHaveBeenCalledTimes(3));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
