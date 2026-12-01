import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadGrid, saveGrid } from "@/lib/storage";
import { MovieGrid } from "./MovieGrid";

const actions = vi.hoisted(() => ({ openGrid: vi.fn(), guessCell: vi.fn(), gridSummary: vi.fn() }));

vi.mock("@/app/movies/grid/actions", () => actions);
vi.mock("convex/react", () => ({
  useQuery: () => [
    { id: "t1", title: "Logan", year: 2017 },
    { id: "t2", title: "Matrix", year: 1999 },
  ],
}));
vi.mock("@/convex/_generated/api", () => ({ api: { game: { titles: "game:titles" } } }));
vi.mock("@/lib/date", async (original) => ({ ...(await original<object>()), warsawDate: () => "2026-12-01" }));

const actor = {
  kind: "actor" as const,
  value: "1",
  label: "z udziałem: Hugh Jackman",
  image: "https://image.tmdb.org/t/p/w185/hugh.jpg",
};
const genre = (value: string) => ({ kind: "genre" as const, value, label: `gatunek: ${value}` });
const decade = { kind: "decade" as const, value: "2010", label: "lata 2010." };
const board = {
  number: 31,
  attempts: [],
  rows: [
    actor,
    { ...actor, value: "2", label: "z udziałem: Zoe Saldaña", image: null },
    { kind: "director" as const, value: "James Cameron", label: "reżyseria: James Cameron" },
  ],
  cols: [genre("akcja"), { kind: "oscar" as const, value: "won", label: "zdobył Oscara" }, decade],
};
const hit = (cell: number, title: string) => ({
  cell,
  correct: true,
  tmdbId: 100 + cell,
  title,
  year: 2017,
  poster: `https://image.tmdb.org/t/p/w500/${cell}.jpg`,
});

async function pick(user: ReturnType<typeof userEvent.setup>, cellLabel: RegExp, title: string) {
  await user.click(screen.getByRole("button", { name: cellLabel }));
  await user.type(screen.getByRole("combobox"), title);
  await user.click(await screen.findByRole("option", { name: new RegExp(title) }));
  await user.click(screen.getByRole("button", { name: "Zgadnij" }));
}

beforeEach(() => {
  actions.openGrid.mockResolvedValue({ ok: true, data: board });
  actions.gridSummary.mockResolvedValue({
    ok: true,
    data: Array.from({ length: 9 }, (_, cell) => ({
      cell,
      total: cell === 0 ? 4 : 0,
      yours: cell === 0 ? 1 : null,
      examples: cell === 1 ? ["Logan (2017)", "X-Men (2000)"] : [],
    })),
  });
});

afterEach(() => {
  localStorage.clear();
  for (const action of Object.values(actions)) action.mockReset();
});

describe("MovieGrid", () => {
  it("renders a two by two board with four attempts", async () => {
    actions.openGrid.mockResolvedValueOnce({
      ok: true,
      data: {
        number: 31,
        rows: [actor, { ...actor, value: "2", label: "z udziałem: Zoe Saldaña" }],
        cols: [genre("akcja"), decade],
        attempts: [],
      },
    });
    render(<MovieGrid />);
    expect(await screen.findAllByRole("button", { name: /Wybierz kratkę/ })).toHaveLength(4);
    expect(screen.getByText("Trafione: 0/4")).toBeInTheDocument();
    expect(screen.getByText("Zostało prób: 4")).toBeInTheDocument();
  });

  it("fills a cell with a fitting movie and explains a miss", async () => {
    const user = userEvent.setup();
    actions.guessCell
      .mockResolvedValueOnce({ ok: true, data: { ...hit(1, "Matrix"), correct: false, year: 1999 } })
      .mockResolvedValueOnce({ ok: true, data: hit(0, "Logan") });
    render(<MovieGrid />);
    expect(screen.getByRole("status")).toHaveTextContent("Układam planszę");
    expect(await screen.findByRole("columnheader", { name: /akcja/ })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: /Hugh Jackman/ })).toBeInTheDocument();
    expect(document.querySelector(".grid-head-photo img")).toHaveAttribute("src", actor.image);
    expect(
      screen.getByRole("rowheader", { name: /Zoe Saldaña/ }).querySelector(".grid-head-initials"),
    ).toHaveTextContent("ZS");
    expect(
      screen.getByRole("columnheader", { name: /zdobył Oscara/ }).querySelector(".grid-head-trophy"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Wybierz kratkę, a potem wpisz film, który pasuje do wiersza i kolumny."),
    ).toBeInTheDocument();

    await pick(user, /Hugh Jackman i zdobył Oscara/, "Matrix");
    expect(actions.guessCell).toHaveBeenLastCalledWith("2026-12-01", 1, "t2");
    expect(await screen.findByText("Matrix (1999) nie pasuje do tej kratki.")).toBeInTheDocument();
    expect(screen.getByText("Zostało prób: 8")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Zamknij wybór kratki" }));
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    await pick(user, /Hugh Jackman i akcja/, "Logan");
    expect(await screen.findByRole("gridcell", { name: "Hugh Jackman i akcja: Logan" })).toBeInTheDocument();
    expect(screen.getByText("Trafione: 1/9")).toBeInTheDocument();
    expect(loadGrid("2026-12-01")).toMatchObject({ attempts: 2, used: ["t2", "t1"] });
  });

  it("ends after the last attempt with rarity, examples and a share text", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    saveGrid("2026-12-01", { hits: [hit(0, "Logan")], attempts: 8, used: ["t1"], summary: null });
    actions.openGrid.mockResolvedValue({
      ok: true,
      data: {
        ...board,
        attempts: [
          { ...hit(0, "Logan"), titleId: "t1" },
          ...Array.from({ length: 7 }, (_, index) => ({
            cell: index + 1,
            titleId: `wrong-${index}`,
            tmdbId: 200 + index,
            correct: false,
            title: `Wrong ${index}`,
            year: 2000,
            poster: null,
          })),
        ],
      },
    });
    actions.guessCell.mockResolvedValue({ ok: true, data: { ...hit(2, "Matrix"), correct: false } });
    render(<MovieGrid />);
    await screen.findByRole("columnheader", { name: /akcja/ });
    await pick(user, /Hugh Jackman i lata 2010/, "Matrix");
    expect(await screen.findByRole("heading", { name: "Trafione 1 z 9" })).toBeInTheDocument();
    expect(actions.gridSummary).toHaveBeenCalledWith("2026-12-01");
    expect(screen.getByText("25%")).toBeInTheDocument();
    expect(screen.getByText("np. Logan (2017), X-Men (2000)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Kopiuj wynik" }));
    expect(writeText.mock.calls[0][0]).toBe("pojednej.com 🎞️ Siatka #31 1/9 (9 prób)\n🟩⬛⬛\n⬛⬛⬛\n⬛⬛⬛");
    expect(screen.getByRole("button", { name: "Skopiowano" })).toBeInTheDocument();
  });

  it("finishes a complete board loaded from storage and shows errors", async () => {
    const full = Array.from({ length: 9 }, (_, cell) => hit(cell, `Film ${cell}`));
    saveGrid("2026-12-01", { hits: full, attempts: 9, used: [], summary: null });
    actions.openGrid.mockResolvedValueOnce({
      ok: true,
      data: {
        ...board,
        attempts: full.map((item) => ({ ...item, titleId: `t${item.cell}` })),
      },
    });
    actions.gridSummary.mockResolvedValueOnce({ ok: false, error: "Ta plansza jest już zamknięta." });
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("blocked"));
    const { unmount } = render(<MovieGrid />);
    expect(await screen.findByRole("heading", { name: "Cała siatka!" })).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("zamknięta");
    await userEvent.setup().click(screen.getByRole("button", { name: "Kopiuj wynik" }));
    expect(screen.getByRole("button", { name: "Kopiuj wynik" })).toBeInTheDocument();
    unmount();
    localStorage.clear();
    actions.openGrid.mockResolvedValueOnce({ ok: false, error: "Nie udało się ułożyć planszy." });
    render(<MovieGrid />);
    expect(await screen.findByRole("alert")).toHaveTextContent("ułożyć planszy");
  });

  it("keeps the cell open when the server cannot check the movie", async () => {
    const user = userEvent.setup();
    actions.guessCell.mockResolvedValue({ ok: false, error: "Nie mamy danych o tym filmie. Wybierz inny." });
    render(<MovieGrid />);
    await screen.findByRole("columnheader", { name: /akcja/ });
    await pick(user, /Hugh Jackman i akcja/, "Logan");
    expect(await screen.findByRole("alert")).toHaveTextContent("Wybierz inny");
    await waitFor(() => expect(screen.getByRole("combobox")).toBeEnabled());
    expect(screen.getByText("Zostało prób: 9")).toBeInTheDocument();
  });
});
