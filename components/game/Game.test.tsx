import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadGame, loadStats, saveGame } from "@/lib/storage";
import { Game } from "./Game";

const state = vi.hoisted(() => ({
  puzzleArgs: [] as number[],
  puzzle: undefined as unknown,
  result: undefined as unknown,
  check: vi.fn(),
  record: vi.fn(),
  resultArgs: [] as unknown[],
}));

vi.mock("convex/react", () => ({
  useConvex: () => ({
    query: (fn: unknown, args: unknown) =>
      String(fn).includes("distribution")
        ? Promise.resolve({ counts: [0, 1, 0, 0, 0, 0, 0], total: 1 })
        : String(fn).includes("hint")
          ? Promise.resolve(
              [
                { label: "Studio", value: "Warner Bros." },
                { label: "Rok premiery", value: "1999" },
              ][(args as { index: number }).index],
            )
          : state.check(fn, args),
  }),
  useMutation: () => state.record,
  useQuery: (fn: unknown, args: unknown) => {
    const name = String((fn as { _name?: string })?._name ?? fn);
    if (name.includes("available")) return ["movies", "cast", "plot", "games"];
    if (name.includes("titles"))
      return [
        { id: "matrix", title: "Matrix", originalTitle: "The Matrix", year: 1999 },
        { id: "mis", title: "Miś", year: 1981 },
      ];
    if (name.includes("puzzle")) {
      if (state.puzzle === "loading") return undefined;
      const revealed = (args as { revealed: number }).revealed;
      state.puzzleArgs.push(revealed);
      return state.puzzle === null
        ? null
        : {
            date: "2026-11-28",
            number: 28,
            sample: true,
            hints: ["Studio", "Rok premiery"],
            frames: Array.from({ length: revealed }, (_, i) => ({ url: `http://x/${i}`, svg: true })),
            lines: Array.from({ length: Math.min(8, revealed + 2) }, (_, i) => `linijka ${i + 1}`),
          };
    }
    if (name.includes("result")) {
      state.resultArgs.push(args);
      return args === "skip" ? undefined : state.result;
    }
    return undefined;
  },
}));

vi.mock("@/convex/_generated/api", () => ({
  api: {
    game: {
      titles: "game:titles",
      available: "game:available",
      puzzle: "game:puzzle",
      result: "game:result",
      checkGuess: "game:checkGuess",
      hint: "game:hint",
      distribution: "game:distribution",
      recordPlay: "game:recordPlay",
    },
  },
}));

const finalResult = {
  title: "Matrix",
  originalTitle: "The Matrix",
  year: 1999,
  poster: null,
  frames: Array.from({ length: 6 }, (_, i) => ({ url: `http://x/${i}`, svg: true })),
};

beforeEach(() => {
  window.localStorage.clear();
  state.puzzle = undefined;
  state.result = finalResult;
  state.resultArgs = [];
  state.puzzleArgs = [];
  state.check.mockReset();
  state.record.mockReset();
  state.record.mockResolvedValue(true);
});

async function guess(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByRole("combobox"), text);
  await user.keyboard("{Enter}{Enter}");
}

describe("Game", () => {
  it("shows the summary again when coming back to a finished puzzle", async () => {
    saveGame("movies", "2026-11-28", {
      attempts: [{ kind: "correct", titleId: "matrix", label: "Matrix (1999)" }],
      recorded: true,
    });
    render(<Game mode="movies" date="2026-11-28" />);
    expect(await screen.findByRole("dialog", { name: "Brawo!" }, { timeout: 3000 })).toBeInTheDocument();
  });

  it("unlocks hints one by one after the ad placeholder and keeps them", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Game mode="movies" date="2026-11-28" />);
    await user.click(screen.getByRole("button", { name: /Podpowiedź: studio/ }));
    const reward = await screen.findByRole("button", { name: "Odbierz podpowiedź" });
    expect(reward).toBeDisabled();
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    await user.click(reward);
    expect(await screen.findByText("Warner Bros.")).toBeInTheDocument();
    expect(loadGame("movies", "2026-11-28").hints).toEqual([{ label: "Studio", value: "Warner Bros." }]);
    await user.click(screen.getByRole("button", { name: /Podpowiedź: rok premiery/ }));
    await user.click(await screen.findByRole("button", { name: "Zamknij" }));
    expect(screen.queryByText("1999")).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it("reveals song lyrics line by line on the sheet in the music room", async () => {
    const user = userEvent.setup();
    state.result = {
      ...finalResult,
      artist: "Wachowscy",
      frames: [],
      lines: Array.from({ length: 6 }, (_, i) => `linijka ${i + 1}`),
    };
    render(<Game mode="music" date="2026-11-28" />);
    expect(screen.getByRole("region", { name: "Pokój z gramofonem" })).toBeInTheDocument();
    expect(screen.getByText("Przykładowa zagadka z tekstem zastępczym")).toBeInTheDocument();
    expect(screen.getByText("linijka 1")).toBeInTheDocument();
    expect(screen.queryByText("linijka 2")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Odsłonięte kadry" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Stos książek: Utwór numer 28" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pomiń linijkę" }));
    expect(screen.getByText("linijka 2")).toBeInTheDocument();
    for (let i = 0; i < 5; i++) await user.click(screen.getByRole("button", { name: "Pomiń linijkę" }));
    expect(screen.getByText("linijka 6")).toBeInTheDocument();
    expect(screen.getByText("Wachowscy, 1999, The Matrix")).toBeInTheDocument();
    expect(screen.getByText("KONIEC UTWORU")).toBeInTheDocument();
    expect(screen.getAllByRole("timer")).toHaveLength(1);
  });

  it("rolls the cast on the cinema screen and guesses from movie titles", async () => {
    const user = userEvent.setup();
    state.result = { ...finalResult, frames: [], lines: Array.from({ length: 8 }, (_, i) => `linijka ${i + 1}`) };
    render(<Game mode="cast" date="2026-11-28" />);
    expect(screen.getByRole("region", { name: "Sala kinowa" })).toBeInTheDocument();
    expect(screen.getByText("Przykładowa zagadka")).toBeInTheDocument();
    expect(document.querySelector(".credits-heading")).toHaveTextContent("Obsada");
    expect(screen.getByText("linijka 3")).toBeInTheDocument();
    expect(screen.queryByText("linijka 4")).not.toBeInTheDocument();
    expect(screen.getByText(/odsłonięte role: 3 z 8/)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Odsłonięte kadry" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Bilet: Obsada numer 28")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pomiń wskazówkę" }));
    expect(screen.getByText("linijka 4")).toBeInTheDocument();
    expect(screen.getByText("Pominięto. Odsłonięto wskazówkę 4.")).toBeInTheDocument();
    for (let i = 0; i < 5; i++) await user.click(screen.getByRole("button", { name: "Pomiń wskazówkę" }));
    expect(screen.getByText("linijka 8")).toBeInTheDocument();
    expect(screen.getByText("KONIEC NAPISÓW")).toBeInTheDocument();
  });

  it("plays a wrong guess, a skip and a win, then saves the result", async () => {
    const user = userEvent.setup();
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    state.check.mockImplementation(async (_fn: unknown, args: { titleId: string }) => ({
      correct: args.titleId === "matrix",
    }));
    render(<Game mode="movies" date="2026-11-28" />);
    expect(screen.getByAltText("Kadr z filmu, kadr 1 z 6")).toBeInTheDocument();
    expect(screen.getByText(/Przykładowa zagadka/)).toBeInTheDocument();

    await guess(user, "mis");
    expect(screen.getByText("Miś (1981)")).toBeInTheDocument();
    expect(screen.getByAltText("Kadr z filmu, kadr 2 z 6")).toBeInTheDocument();
    expect(screen.getByText("Źle. Odsłonięto kadr 2.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Pomiń kadr" }));
    expect(screen.getByText("Pominięto. Odsłonięto kadr 3.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Pokaż kadr 1" }));
    expect(screen.getByAltText("Kadr z filmu, kadr 1 z 6")).toBeInTheDocument();

    await guess(user, "matrix");
    expect(vibrate).toHaveBeenCalledWith(90);
    expect(screen.getByText("Brawo, to Matrix (1999).")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Matrix" })).toBeInTheDocument();
    expect(screen.getByText("WYGRANA")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Następna zagadka: Obsada" })).toHaveAttribute("href", "/movies/cast");
    const summary = await screen.findByRole("dialog", { name: "Brawo!" }, { timeout: 3000 });
    await userEvent.click(within(summary).getByRole("button", { name: "Wróć do zagadki" }));
    expect(screen.queryByRole("dialog", { name: "Brawo!" })).not.toBeInTheDocument();
    expect(document.querySelector(".celebration")).toBeInTheDocument();
    expect(screen.getAllByRole("timer")).toHaveLength(2);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(state.resultArgs).toContainEqual({ mode: "movies", date: "2026-11-28", attempts: ["mis", null, "matrix"] });

    const stats = loadStats("movies");
    expect(stats.played).toBe(1);
    expect(stats.distribution[2]).toBe(1);
    expect(loadGame("movies", "2026-11-28").recorded).toBe(true);
    expect(state.record).toHaveBeenCalledWith(
      expect.objectContaining({ mode: "movies", date: "2026-11-28", attempts: ["mis", null, "matrix"] }),
    );
    expect(state.record.mock.calls[0][0].player).toMatch(/^[0-9a-f-]{36}$/);
    expect(await screen.findByText("Jak poszło innym", { exact: false })).toHaveTextContent("(1 gracz)");
  });

  it("restores a finished game and loses after six skips without touching stats in the archive", async () => {
    const user = userEvent.setup();
    render(<Game mode="games" date="2026-11-26" archive />);
    for (let i = 0; i < 6; i++) await user.click(screen.getByRole("button", { name: "Pomiń kadr" }));
    expect(screen.getByText("KONIEC SESJI")).toBeInTheDocument();
    expect(screen.getByText("Tym razem się nie udało")).toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
    expect(loadStats("games").played).toBe(0);
    expect(loadGame("games", "2026-11-26", true).attempts).toHaveLength(6);
  });

  it("asks only for the revealed frames and keeps the last frame while the next one loads", async () => {
    const user = userEvent.setup();
    const { container } = render(<Game mode="movies" date="2026-11-28" />);
    expect(Math.max(...state.puzzleArgs)).toBe(1);
    await user.click(screen.getByRole("button", { name: "Pomiń kadr" }));
    expect(Math.max(...state.puzzleArgs)).toBe(2);
    expect(screen.getByAltText("Kadr z filmu, kadr 2 z 6")).toHaveAttribute("draggable", "false");
    expect(container.querySelector(".cinema-screen [role=status]")).toBeNull();
  });

  it("keeps the clues and hints on screen while the next line loads", async () => {
    const user = userEvent.setup();
    const view = render(<Game mode="plot" date="2026-11-28" />);
    expect(screen.getByText("linijka 1")).toBeInTheDocument();
    state.puzzle = "loading";
    view.rerender(<Game mode="plot" date="2026-11-28" />);
    expect(screen.getByText("linijka 1")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Podpowiedzi" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Pomiń/ }));
    expect(screen.getByText("linijka 1")).toBeInTheDocument();
  });

  it("moves between revealed frames with the arrow keys outside the answer field", async () => {
    const user = userEvent.setup();
    render(<Game mode="movies" date="2026-11-26" archive />);
    await user.click(screen.getByRole("button", { name: "Pomiń kadr" }));
    await user.click(screen.getByRole("button", { name: "Pokaż kadr 1" }));
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "Pokaż kadr 2" })).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "Pokaż kadr 2" })).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("button", { name: "Pokaż kadr 1" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("combobox"));
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "Pokaż kadr 1" })).toHaveAttribute("aria-pressed", "true");
  });

  it("tells the player when the answer could not be checked", async () => {
    const user = userEvent.setup();
    state.check.mockRejectedValue(new Error("offline"));
    render(<Game mode="movies" date="2026-11-28" />);
    await guess(user, "mis");
    expect(screen.getByText(/Nie udało się sprawdzić odpowiedzi/)).toBeInTheDocument();
    expect(screen.queryByText("Miś (1981)")).not.toBeInTheDocument();
  });

  it("tells the player about a slow connection while the puzzle loads", () => {
    vi.useFakeTimers();
    state.puzzle = "loading";
    render(<Game mode="movies" date="2026-11-28" />);
    expect(screen.queryByText("Wolne połączenie, wciąż wczytuję zagadkę")).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(8000);
    });
    expect(screen.getByText("Wolne połączenie, wciąż wczytuję zagadkę")).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("explains a missing puzzle", () => {
    state.puzzle = null;
    const { rerender } = render(<Game mode="games" date="2026-11-28" />);
    expect(screen.getByRole("heading", { name: "Dzisiejsza sesja jeszcze się nie zaczęła" })).toBeInTheDocument();
    rerender(<Game mode="movies" date="2026-01-01" archive />);
    expect(screen.getByRole("heading", { name: "Nie ma takiej zagadki" })).toBeInTheDocument();
  });

  it("switches to the next day when the countdown ends", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date("2026-11-28T22:59:58Z"));
    const onDayChange = vi.fn();
    window.localStorage.setItem(
      "pojednej:v1:game:movies:2026-11-28",
      JSON.stringify({ attempts: [{ kind: "correct", titleId: "matrix", label: "Matrix (1999)" }], recorded: true }),
    );
    render(<Game mode="movies" date="2026-11-28" onDayChange={onDayChange} />);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onDayChange).toHaveBeenCalled();
    vi.useRealTimers();
  });
});
