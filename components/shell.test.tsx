import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { lineCount } from "@/lib/modes";
import { ConvexClientProvider } from "./ConvexClientProvider";
import { HowToPlay } from "./modals/HowToPlay";
import { SettingsModal } from "./modals/Settings";
import { SiteHeader } from "./SiteHeader";

vi.mock("convex/react", () => ({ useQuery: () => undefined }));
vi.mock("@/app/movies/higher-lower/actions", () => ({
  startDuel: async () => ({ ok: false, error: "brak" }),
  answerDuel: async () => ({ ok: false, error: "brak" }),
  saveDuelName: async () => ({ ok: false, error: "brak" }),
}));
vi.mock("@/app/movies/detective/actions", () => ({
  openCase: async () => ({ ok: false, error: "brak" }),
  guessMovie: async () => ({ ok: false, error: "brak" }),
  revealCase: async () => ({ ok: false, error: "brak" }),
}));
vi.mock("@/app/movies/grid/actions", () => ({
  openGrid: async () => ({ ok: false, error: "brak" }),
  guessCell: async () => ({ ok: false, error: "brak" }),
  gridSummary: async () => ({ ok: false, error: "brak" }),
}));
vi.mock("@/convex/_generated/api", () => ({
  api: { game: { available: "game:available" }, duel: { leaderboard: "duel:leaderboard" } },
}));

vi.mock("./game/Game", () => ({
  Game: ({ mode, date, archive, onStats }: { mode: string; date: string; archive?: boolean; onStats?: () => void }) => (
    <div>
      <p>
        gra {mode} {date}
        {archive ? " archiwum" : ""}
      </p>
      <button type="button" onClick={onStats}>
        pokaż statystyki
      </button>
    </div>
  ),
}));

vi.mock("./archive/ArchiveList", () => ({
  ArchiveList: ({ mode }: { mode: string }) => <p>lista {mode}</p>,
}));

describe("SiteHeader", () => {
  it("leads the logo to the dashboard and hides the archive there", () => {
    render(<SiteHeader onHelp={vi.fn()} onStats={vi.fn()} onSettings={vi.fn()} />);
    expect(screen.getByRole("link", { name: "pojednej.com, strona główna" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("link", { name: "Archiwum" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Statystyki" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("opens panels for the current mode", async () => {
    const onHelp = vi.fn();
    const onStats = vi.fn();
    const onSettings = vi.fn();
    render(<SiteHeader mode="games" onHelp={onHelp} onStats={onStats} onSettings={onSettings} />);
    expect(screen.getByRole("link", { name: "Archiwum" })).toHaveAttribute("href", "/archive/games");
    await userEvent.click(screen.getByRole("button", { name: "Jak grać" }));
    await userEvent.click(screen.getByRole("button", { name: "Statystyki" }));
    await userEvent.click(screen.getByRole("button", { name: "Ustawienia" }));
    expect(onHelp).toHaveBeenCalled();
    expect(onStats).toHaveBeenCalled();
    expect(onSettings).toHaveBeenCalled();
  });
});

describe("modals", () => {
  it("opens the help dialog and closes it with the button, the backdrop and Escape", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<HowToPlay open onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "Jak grać" });
    expect(dialog).toHaveAttribute("open");
    await userEvent.click(screen.getByRole("button", { name: "Zaczynam" }));
    await userEvent.click(screen.getByRole("button", { name: "Zamknij" }));
    await userEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(3);
    rerender(<HowToPlay open={false} onClose={onClose} />);
    expect(dialog).not.toHaveAttribute("open");
  });

  it("explains the rules of every mode in its own words", () => {
    const cases = [
      [undefined, /po kadrze/, "Sześć kadrów, od najtrudniejszego", /reżysera/],
      ["movies", /po kadrze/, "Sześć kadrów, od najtrudniejszego", /reżysera/],
      ["games", /po zrzucie ekranu/, "Sześć zrzutów, od najtrudniejszego", /gatunek/],
      ["cast", /po obsadzie/, "8 aktorów, od epizodów do gwiazdy", /Na starcie widać 3 aktorów/],
      ["plot", /po fabule/, `${lineCount("plot")} wskazówek o fabule`, /Imiona i nazwy są zakryte/],
      ["music", /po tekście/, "6 linijek tekstu, od najtrudniejszej", /wykonawcę/],
      ["duel", /Gra bez limitu/, "Dwa plakaty do wyboru", /osobne rankingi/],
      ["grid", /siatka 3 na 3/, "Kratka łączy wiersz i kolumnę", /9 prób na całą planszę/],
      ["detective", /po poszlakach/, "Sześć poszlak: rok, gatunek, kraj, reżyseria, obsada, zarobki", /Masz 8 prób/],
    ] as const;
    for (const [mode, lead, picture, detail] of cases) {
      const { unmount } = render(<HowToPlay open onClose={() => {}} mode={mode} />);
      const dialog = screen.getByRole("dialog", { name: "Jak grać" });
      expect(within(dialog).getByText(lead)).toBeInTheDocument();
      expect(within(dialog).getByLabelText(picture)).toBeInTheDocument();
      expect(within(dialog).getAllByText(detail).length).toBeGreaterThan(0);
      unmount();
    }
    render(<HowToPlay open onClose={() => {}} mode="duel" />);
    expect(screen.queryByText(/Utknąłeś/)).not.toBeInTheDocument();
    expect(screen.getByText("Pierwsza pomyłka kończy grę.", { exact: false })).toBeInTheDocument();
  });

  it("starts the plot guide with the setting when the plot shows two clues at once", async () => {
    vi.resetModules();
    vi.doMock("@/lib/modes", async (original) => ({
      ...(await original<object>()),
      startLines: (mode: string) => (mode === "plot" ? 2 : 1),
    }));
    const { HowToPlay: Fresh } = await import("./modals/HowToPlay");
    render(<Fresh open onClose={() => {}} mode="plot" />);
    expect(screen.getByText(/gatunek i pierwszy fragment fabuły/)).toBeInTheDocument();
    vi.doUnmock("@/lib/modes");
    vi.resetModules();
  });

  it("changes the theme and the motion setting", async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
    render(<SettingsModal open onClose={() => {}} />);
    expect(screen.getByRole("radio", { name: "Ciemny" })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: "Jasny" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    await userEvent.click(screen.getByRole("radio", { name: "Ograniczone" }));
    expect(document.documentElement.dataset.motion).toBe("reduced");
    expect(JSON.parse(window.localStorage.getItem("pojednej:v1:settings")!)).toEqual({
      theme: "light",
      motion: "reduced",
    });
  });
});

describe("app shell", () => {
  it("shows the help on the first visit only and renders the daily game", async () => {
    const { DailyPage } = await import("./AppShell");
    const { unmount } = render(<DailyPage mode="movies" />);
    expect(screen.getByRole("dialog", { name: "Jak grać" })).toHaveAttribute("open");
    expect(screen.getByText(/^gra movies \d{4}-\d{2}-\d{2}$/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Zaczynam" }));
    await userEvent.click(screen.getByRole("button", { name: "Ustawienia" }));
    expect(screen.getByRole("dialog", { name: "Ustawienia" })).toBeInTheDocument();
    unmount();
    render(<DailyPage mode="games" />);
    expect(document.querySelector("dialog")).not.toHaveAttribute("open");
  });

  it("opens stats from the game and renders archive pages", async () => {
    window.localStorage.setItem("pojednej:v1:help", JSON.stringify({ seen: true }));
    const { DailyPage, ArchiveListPage, ArchiveGamePage } = await import("./AppShell");
    const { unmount } = render(<DailyPage mode="movies" />);
    await userEvent.click(screen.getByRole("button", { name: "pokaż statystyki" }));
    expect(screen.getByRole("dialog", { name: "Statystyki: Filmy" })).toBeInTheDocument();
    unmount();
    const list = render(<ArchiveListPage mode="games" />);
    expect(screen.getByText("lista games")).toBeInTheDocument();
    list.unmount();
    render(<ArchiveGamePage mode="movies" number={27} />);
    expect(screen.getByText("gra movies 2026-11-27 archiwum")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Wróć do archiwum" })).toHaveAttribute("href", "/archive/movies");
    await userEvent.click(screen.getByRole("button", { name: "pokaż statystyki" }));
    expect(screen.getByRole("dialog", { name: "Statystyki: Filmy" })).toBeInTheDocument();
  });

  it("renders the higher or lower game in a dark page", async () => {
    window.localStorage.setItem("pojednej:v1:help", JSON.stringify({ seen: true }));
    const { DuelPage } = await import("./AppShell");
    const { container } = render(<DuelPage />);
    expect(container.firstElementChild).toHaveClass("duel-page");
    expect(screen.getByRole("heading", { name: "Wyżej czy niżej" })).toBeInTheDocument();
  });

  it("renders the movie grid in its own page with its own help", async () => {
    const { GridPage } = await import("./AppShell");
    render(<GridPage />);
    expect(screen.getByRole("heading", { name: "Filmowa siatka" })).toBeInTheDocument();
    expect(screen.getByText(/siatka 3 na 3/)).toBeInTheDocument();
    const { default: Route, metadata } = await import("@/app/movies/grid/page");
    expect(metadata.alternates?.canonical).toBe("/movies/grid");
    expect(Route().type).toBe(GridPage);
  });

  it("renders the detective case in its own page with its own help", async () => {
    const { DetectivePage } = await import("./AppShell");
    const { container } = render(<DetectivePage />);
    expect(container.firstElementChild).toHaveClass("detective-page");
    expect(screen.getByRole("heading", { name: "Detektyw" })).toBeInTheDocument();
    expect(screen.getByText(/po poszlakach/)).toBeInTheDocument();
    const { default: Route, metadata } = await import("@/app/movies/detective/page");
    expect(metadata.alternates?.canonical).toBe("/movies/detective");
    expect(Route().type).toBe(DetectivePage);
  });

  it("renders the dashboard on the home page", async () => {
    window.localStorage.setItem("pojednej:v1:help", JSON.stringify({ seen: true }));
    const { HomePage } = await import("./AppShell");
    render(<HomePage />);
    expect(screen.getByRole("heading", { name: "Filmy" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Gry" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Statystyki" }));
    expect(screen.getByRole("dialog", { name: "Statystyki: Filmy" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Muzyka" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Gry" }));
    expect(screen.getByRole("dialog", { name: "Statystyki: Gry" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gry" })).toHaveAttribute("aria-pressed", "true");
  });

  it("renders a skeleton placeholder", async () => {
    const { GameSkeleton } = await import("./AppShell");
    const { container } = render(<GameSkeleton />);
    expect(container.firstChild).toBeInTheDocument();
  });
});

describe("ConvexClientProvider", () => {
  it("explains how to configure the backend when the address is missing", () => {
    render(
      <ConvexClientProvider>
        <p>gra</p>
      </ConvexClientProvider>,
    );
    expect(screen.getByText(/NEXT_PUBLIC_CONVEX_URL/)).toBeInTheDocument();
  });
});

describe("keyboard inset", () => {
  it("tracks the on-screen keyboard height", async () => {
    const { useKeyboardInset } = await import("@/lib/hooks");
    const listeners: Record<string, () => void> = {};
    const viewport = {
      height: 500,
      offsetTop: 0,
      addEventListener: (type: string, cb: () => void) => (listeners[type] = cb),
      removeEventListener: vi.fn(),
    };
    Object.defineProperty(window, "visualViewport", { value: viewport, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
    function Probe() {
      useKeyboardInset();
      return null;
    }
    const { unmount } = render(<Probe />);
    expect(document.documentElement.style.getPropertyValue("--kb")).toBe("300px");
    viewport.height = 800;
    act(() => listeners.resize());
    expect(document.documentElement.style.getPropertyValue("--kb")).toBe("0px");
    unmount();
    expect(document.documentElement.style.getPropertyValue("--kb")).toBe("");
    expect(viewport.removeEventListener).toHaveBeenCalledTimes(2);
  });
});
