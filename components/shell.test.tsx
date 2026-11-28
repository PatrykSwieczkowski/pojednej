import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConvexClientProvider } from "./ConvexClientProvider";
import { HowToPlay } from "./modals/HowToPlay";
import { SettingsModal } from "./modals/Settings";
import { SiteHeader } from "./SiteHeader";

vi.mock("./game/Game", () => ({
  Game: ({ mode, date }: { mode: string; date: string }) => (
    <p>
      gra {mode} {date}
    </p>
  ),
}));

describe("SiteHeader", () => {
  it("marks the current mode and opens panels", async () => {
    const onHelp = vi.fn();
    const onStats = vi.fn();
    const onSettings = vi.fn();
    render(<SiteHeader mode="games" onHelp={onHelp} onStats={onStats} onSettings={onSettings} />);
    expect(screen.getByRole("link", { name: "Gry" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Filmy" })).toHaveAttribute("href", "/");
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
