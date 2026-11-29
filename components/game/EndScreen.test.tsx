import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { warsawDate } from "@/lib/date";
import { saveGame } from "@/lib/storage";
import { EndScreen } from "./EndScreen";

const archive = vi.hoisted(() => ({ rows: undefined as { date: string; number: number }[] | undefined }));

vi.mock("convex/react", () => ({ useQuery: () => archive.rows }));
vi.mock("@/convex/_generated/api", () => ({ api: { game: { archive: "game:archive" } } }));

const result = {
  title: "Matrix",
  year: 1999,
  poster: { url: "http://x/p.svg", svg: true },
};

const matchMedia = window.matchMedia;

afterEach(() => {
  window.localStorage.clear();
  archive.rows = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.matchMedia = matchMedia;
  Reflect.deleteProperty(navigator, "share");
});

describe("EndScreen", () => {
  it("celebrates a win, shares the result and points to the next puzzle and the archive", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    archive.rows = [
      { date: "2026-11-29", number: 29 },
      { date: "2026-11-28", number: 28 },
      { date: "2026-11-27", number: 27 },
      { date: "2026-11-26", number: 26 },
    ];
    saveGame("movies", "2026-11-27", { attempts: [{ kind: "skip" }], recorded: false }, true);
    const onClose = vi.fn();
    render(
      <EndScreen
        mode="movies"
        date="2026-11-29"
        archive={false}
        status="won"
        attempts={[{ kind: "skip" }, { kind: "correct", titleId: "m", label: "Matrix (1999)" }]}
        result={result}
        share="wynik"
        streak={3}
        next={{ href: "/games", label: "Gry" }}
        onClose={onClose}
      />,
    );
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    expect(screen.getByRole("dialog", { name: "Brawo!" })).toBeInTheDocument();
    expect(screen.getByText("Trafione w 2. próbie")).toBeInTheDocument();
    expect(screen.getByAltText("Plakat: Matrix")).toBeInTheDocument();
    expect(screen.getByLabelText("Twój wynik: 2 z 6")).toBeInTheDocument();
    expect(screen.getByText("Seria: 3 dni")).toBeInTheDocument();
    const next = screen.getByRole("link", { name: "Zagraj teraz: Gry" });
    expect(next).toHaveAttribute("href", "/games");
    expect(next).toHaveFocus();
    expect(screen.getByRole("link", { name: /Nadrób zaległe w archiwum/ })).toHaveAttribute("href", "/archive/movies");
    expect(screen.getByText("W archiwum czekają jeszcze 2 zagadki")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent(/^\d{2}:\d{2}:\d{2}$/);
    await user.click(screen.getByRole("button", { name: "Kopiuj wynik" }));
    expect(writeText).toHaveBeenCalledWith("wynik");
    expect(await screen.findByRole("button", { name: "Skopiowano" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Wróć do zagadki" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("after a loss in the archive leads straight to the next unplayed archive puzzle", async () => {
    archive.rows = [
      { date: warsawDate(), number: 99 },
      { date: "2026-11-20", number: 20 },
      { date: "2026-11-19", number: 19 },
    ];
    render(
      <EndScreen
        mode="games"
        date="2026-11-20"
        archive
        status="lost"
        attempts={Array.from({ length: 6 }, () => ({ kind: "skip" as const }))}
        result={null}
        share="wynik"
        streak={0}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Tym razem nie wyszło" })).toBeInTheDocument();
    expect(screen.getByText("Odpowiedź to")).toBeInTheDocument();
    expect(screen.getByText("Odsłaniam tytuł")).toBeInTheDocument();
    expect(screen.getByLabelText("Twój wynik: bez trafienia")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Następna z archiwum: #19/ })).toHaveAttribute("href", "/archive/games/19");
    expect(screen.getByText("W archiwum czeka jeszcze 1 zagadka")).toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
    expect(screen.queryByText(/Seria/)).not.toBeInTheDocument();
  });

  it("sends the result through the phone share sheet and handles an empty archive", async () => {
    const user = userEvent.setup();
    const share = vi
      .fn()
      .mockRejectedValueOnce(new DOMException("x", "AbortError"))
      .mockRejectedValueOnce(new Error("nope"));
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    window.matchMedia = vi.fn(() => ({ matches: true }) as MediaQueryList);
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("blocked"));
    archive.rows = [{ date: "2026-11-29", number: 29 }];
    render(
      <EndScreen
        mode="movies"
        date="2026-11-29"
        archive={false}
        status="won"
        attempts={[{ kind: "correct", titleId: "m", label: "Matrix" }]}
        result={result}
        share="wynik"
        streak={1}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText("Seria: 1 dzień")).toBeInTheDocument();
    expect(screen.getByText("Wszystkie wcześniejsze zagadki masz za sobą")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Wróć do wszystkich zagadek" })).toHaveAttribute("href", "/");
    await user.click(screen.getByRole("button", { name: "Udostępnij wynik" }));
    await user.click(screen.getByRole("button", { name: "Udostępnij wynik" }));
    expect(share).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole("button", { name: "Nie udało się skopiować" })).toBeInTheDocument();
  });

  it("names larger archive backlogs correctly", () => {
    archive.rows = Array.from({ length: 13 }, (_, index) => ({
      date: `2026-10-${String(index + 1).padStart(2, "0")}`,
      number: index + 1,
    }));
    render(
      <EndScreen
        mode="movies"
        date="2026-11-29"
        archive={false}
        status="lost"
        attempts={[]}
        result={result}
        share=""
        streak={0}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText("W archiwum czeka jeszcze 13 zagadek")).toBeInTheDocument();
  });
});
