import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { warsawDate } from "@/lib/date";
import { saveGame } from "@/lib/storage";
import { CurtainEnding, ScreenEnding, endingStyle, type EndingProps } from "./Ending";

const archive = vi.hoisted(() => ({ rows: undefined as { date: string; number: number }[] | undefined }));

vi.mock("convex/react", () => ({ useQuery: () => archive.rows }));
vi.mock("@/convex/_generated/api", () => ({ api: { game: { archive: "game:archive" } } }));

const won: EndingProps = {
  mode: "movies",
  date: "2026-11-29",
  archive: false,
  status: "won",
  attempts: [
    { kind: "skip" },
    { kind: "wrong", titleId: "x", label: "X" },
    { kind: "correct", titleId: "m", label: "Matrix" },
  ],
  result: { title: "Matrix", year: 1999, poster: null },
  streak: 3,
  next: { href: "/games", label: "Gry" },
  onClose: () => {},
};

afterEach(() => {
  window.localStorage.clear();
  archive.rows = undefined;
  vi.useRealTimers();
});

describe("endingStyle", () => {
  it("lets the address pick the style and falls back to the feature switch", () => {
    expect(endingStyle("?koniec=kurtyna")).toBe("curtain");
    expect(endingStyle("?koniec=ekran")).toBe("screen");
    expect(endingStyle("")).toBe("screen");
  });
});

describe("ScreenEnding", () => {
  it("shows a film end card with the next puzzle and the archive backlog", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onClose = vi.fn();
    archive.rows = [
      { date: warsawDate(), number: 99 },
      { date: "2026-11-28", number: 28 },
      { date: "2026-11-27", number: 27 },
      { date: "2026-11-26", number: 26 },
    ];
    saveGame("movies", "2026-11-27", { attempts: [{ kind: "skip" }], recorded: false }, true);
    render(<ScreenEnding {...won} onClose={onClose} />);
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    expect(screen.getByRole("dialog", { name: "Brawo!" })).toBeInTheDocument();
    expect(screen.getByText("Koniec")).toBeInTheDocument();
    expect(screen.getByText("1999, trafione w 3. próbie, seria 3 dni")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Twój wynik: 3 z 6" })).toBeInTheDocument();
    const next = screen.getByRole("link", { name: "Zagraj teraz: Gry" });
    expect(next).toHaveFocus();
    expect(screen.getByRole("link", { name: /Nadrób zaległe w archiwum/ })).toHaveTextContent(
      "W archiwum czekają jeszcze 2 zagadki",
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole("button", { name: "Wróć do zagadki" }));
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("shows a retro menu on the game monitor and a paper card for music", () => {
    archive.rows = [{ date: "2026-11-29", number: 29 }];
    const { unmount } = render(
      <ScreenEnding
        {...won}
        mode="games"
        status="lost"
        attempts={[]}
        next={undefined}
        result={{ title: "Hades", year: 2020, poster: null }}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Tym razem nie wyszło" })).toBeInTheDocument();
    expect(screen.getByText("SESJA #29 PRZEGRANA")).toBeInTheDocument();
    expect(screen.getByText("HADES")).toBeInTheDocument();
    expect(screen.getByText("Wszystkie wcześniejsze zagadki masz za sobą")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Wróć do zagadki" })).toHaveTextContent("Wróć do zrzutów");
    unmount();
    render(<ScreenEnding {...won} mode="music" archive streak={0} result={null} />);
    expect(screen.getByText("Odsłaniam tytuł")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Wróć do zagadki" })).toHaveTextContent("Wróć do tekstu");
  });
});

describe("CurtainEnding", () => {
  it("closes the curtain with the answer and leads to the next archive puzzle", () => {
    archive.rows = [
      { date: "2026-11-20", number: 20 },
      { date: "2026-11-19", number: 19 },
      { date: "2026-11-18", number: 18 },
    ];
    render(
      <CurtainEnding
        {...won}
        date="2026-11-20"
        archive
        status="lost"
        attempts={Array.from({ length: 6 }, () => ({ kind: "skip" as const }))}
      />,
    );
    expect(screen.getByRole("heading", { name: "Tym razem nie wyszło" })).toBeInTheDocument();
    expect(screen.getByText("Odpowiedź to")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Twój wynik: bez trafienia" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Następna z archiwum: #19/ })).toHaveAttribute(
      "href",
      "/archive/movies/19",
    );
    expect(screen.getByText("W archiwum czekają jeszcze 2 zagadki")).toBeInTheDocument();
  });

  it("names large backlogs and single puzzles correctly", () => {
    archive.rows = Array.from({ length: 14 }, (_, index) => ({
      date: `2026-10-${String(index + 1).padStart(2, "0")}`,
      number: index + 1,
    }));
    const { unmount } = render(<CurtainEnding {...won} mode="games" />);
    expect(screen.getByText("W archiwum czeka jeszcze 14 zagadek")).toBeInTheDocument();
    expect(screen.getByText("To był")).toBeInTheDocument();
    unmount();
    archive.rows = [{ date: "2026-10-01", number: 1 }];
    render(<CurtainEnding {...won} mode="music" streak={1} />);
    expect(screen.getByText("W archiwum czeka jeszcze 1 zagadka")).toBeInTheDocument();
    expect(screen.getByText("1999, trafione w 3. próbie, seria 1 dzień")).toBeInTheDocument();
  });
});
