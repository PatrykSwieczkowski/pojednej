import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { compareMovies, solvedFeedback, type DetectiveGuess, type MovieFacts } from "@/lib/detective";
import { loadCase, loadCaseStats, saveCase } from "@/lib/storage";
import { Detective } from "./Detective";

const actions = vi.hoisted(() => ({ openCase: vi.fn(), guessMovie: vi.fn(), revealCase: vi.fn() }));

vi.mock("@/app/movies/detective/actions", () => actions);
vi.mock("convex/react", () => ({
  useQuery: () => [
    { id: "t1", title: "Incepcja", year: 2010 },
    { id: "t2", title: "Matrix", year: 1999 },
    { id: "t3", title: "Titanic", year: 1997 },
  ],
}));
vi.mock("@/convex/_generated/api", () => ({ api: { game: { titles: "game:titles" } } }));
vi.mock("@/lib/date", async (original) => ({ ...(await original<object>()), warsawDate: () => "2026-12-01" }));

const facts = (id: number, overrides: Partial<MovieFacts> = {}): MovieFacts => ({
  id,
  title: `Film ${id}`,
  year: 1999,
  poster: `https://image.tmdb.org/t/p/w500/${id}.jpg`,
  genres: ["akcja", "sci-fi"],
  countries: ["Stany Zjednoczone", "Wielka Brytania", "Kanada"],
  directors: ["Lana Wachowski", "Lilly Wachowski"],
  cast: [{ id: 1, name: "Keanu Reeves" }],
  revenue: 460_000_000,
  ...overrides,
});
const answer = facts(603);
const wrong: DetectiveGuess = {
  titleId: "t1",
  title: "Incepcja",
  year: 2010,
  poster: null,
  correct: false,
  feedback: compareMovies(facts(27205, { year: 2010, cast: [], revenue: null, directors: ["Nolan"] }), answer),
};
const solved: DetectiveGuess = {
  titleId: "t2",
  title: "Matrix",
  year: 1999,
  poster: answer.poster,
  correct: true,
  feedback: solvedFeedback(answer),
};

async function guess(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByRole("combobox"), text);
  await user.click(await screen.findByRole("option", { name: new RegExp(text, "i") }));
  await user.click(screen.getByRole("button", { name: "Zgadnij" }));
}

beforeEach(() => {
  actions.openCase.mockResolvedValue({ ok: true, data: { number: 31 } });
  actions.revealCase.mockResolvedValue({
    ok: true,
    data: { title: "Matrix", year: 1999, poster: answer.poster, facts: answer },
  });
});

afterEach(() => {
  localStorage.clear();
  for (const action of Object.values(actions)) action.mockReset();
});

describe("Detective", () => {
  it("collects clues, solves the case, shares it and counts the streak", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    actions.guessMovie
      .mockResolvedValueOnce({ ok: true, data: wrong })
      .mockResolvedValueOnce({ ok: true, data: solved });
    render(<Detective />);
    expect(screen.getByText("Sprawa #31")).toBeInTheDocument();
    expect(screen.getByText(/Wpisz dowolny film/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("combobox")).toBeEnabled());
    await guess(user, "Incepcja");
    expect(actions.guessMovie).toHaveBeenCalledWith("2026-12-01", "t1");
    const row = await screen.findByText("Incepcja");
    const cells = within(row.closest("li")!);
    expect(cells.getByText("2010")).toBeInTheDocument();
    expect(cells.getByText(/, szukany ma lat mniej/)).toBeInTheDocument();
    expect(cells.getByText("USA, Wlk. Brytania +1")).toBeInTheDocument();
    expect(cells.getAllByText("brak danych", { exact: false }).length).toBeGreaterThan(0);
    expect(screen.getByText("Zostało prób: 7 z 8")).toBeInTheDocument();
    expect(loadCase("2026-12-01").guesses).toHaveLength(1);

    await guess(user, "Matrix");
    expect(await screen.findByText("Sprawa rozwiązana w 2. próbie")).toBeInTheDocument();
    expect(actions.revealCase).toHaveBeenCalledWith("2026-12-01", ["t1", "t2"]);
    expect(screen.getByRole("heading", { name: /^Matrix/ })).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(loadCaseStats()).toMatchObject({ played: 1, won: 1, streak: 1, last: "2026-12-01" });
    await user.click(screen.getByRole("button", { name: "Kopiuj wynik" }));
    expect(writeText.mock.calls[0][0]).toMatch(/^pojednej\.com 🕵️ Detektyw #31 2\/8/);
    expect(screen.getByRole("button", { name: "Skopiowano" })).toBeInTheDocument();
  });

  it("explains errors from the server and keeps the attempt", async () => {
    const user = userEvent.setup();
    actions.guessMovie.mockResolvedValue({ ok: false, error: "Nie mamy danych o tym filmie. Wybierz inny." });
    render(<Detective />);
    await waitFor(() => expect(screen.getByRole("combobox")).toBeEnabled());
    await guess(user, "Titanic");
    expect(await screen.findByRole("alert")).toHaveTextContent("Wybierz inny");
    expect(screen.getByText("Zostało prób: 8 z 8")).toBeInTheDocument();
  });

  it("shows a closed case and reveals an unfinished answer after a reload", async () => {
    actions.openCase.mockResolvedValueOnce({ ok: false, error: "Ta zagadka jest już zamknięta." });
    const { unmount } = render(<Detective />);
    expect(await screen.findByRole("alert")).toHaveTextContent("zamknięta");
    expect(screen.getByRole("combobox")).toBeDisabled();
    unmount();

    const lost = Array.from({ length: 8 }, (_, index) => ({ ...wrong, titleId: `x${index}` }));
    saveCase("2026-12-01", { guesses: lost, answer: null, recorded: false });
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("blocked"));
    render(<Detective />);
    expect(await screen.findByText("Sprawca się wymknął")).toBeInTheDocument();
    expect(loadCaseStats()).toMatchObject({ played: 1, won: 0, streak: 0 });
    await userEvent.setup().click(screen.getByRole("button", { name: "Kopiuj wynik" }));
    expect(screen.getByRole("button", { name: "Kopiuj wynik" })).toBeInTheDocument();
  });

  it("shows an error when the answer cannot be revealed", async () => {
    const user = userEvent.setup();
    actions.guessMovie.mockResolvedValue({ ok: true, data: solved });
    actions.revealCase.mockResolvedValue({ ok: false, error: "Najpierw dokończ śledztwo." });
    render(<Detective />);
    await waitFor(() => expect(screen.getByRole("combobox")).toBeEnabled());
    await guess(user, "Matrix");
    expect(await screen.findByRole("alert")).toHaveTextContent("Najpierw dokończ");
    expect(screen.getByRole("status")).toHaveTextContent("Otwieram akta");
  });
});
