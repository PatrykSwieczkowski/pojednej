import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import GamesPage, { metadata as gamesMetadata } from "./games/page";
import RootLayout, { metadata, viewport } from "./layout";
import MoviesPage, { metadata as moviesMetadata } from "./movies/page";
import Home, { metadata as homeMetadata } from "./page";

vi.mock("next/font/google", () => ({
  Big_Shoulders: () => ({ variable: "font-marquee" }),
  Atkinson_Hyperlegible_Next: () => ({ variable: "font-body" }),
  Bricolage_Grotesque: () => ({ className: "font-brand" }),
}));

vi.mock("@/components/AppShell", () => ({
  DailyPage: ({ mode }: { mode: string }) => <p>tryb {mode}</p>,
  HomePage: () => <p>pulpit</p>,
}));

vi.mock("@/components/ConvexClientProvider", () => ({
  ConvexClientProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe("pages", () => {
  it("renders the dashboard and both modes", () => {
    const { container } = render(<Home />);
    expect(screen.getByText("pulpit")).toBeInTheDocument();
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(data).toMatchObject({ "@type": "WebSite", inLanguage: "pl-PL" });
    expect(data.hasPart.map((part: { name: string }) => part.name)).toEqual(["Filmy", "Gry", "Muzyka"]);
    expect(homeMetadata.alternates?.canonical).toBe("/");
    render(<MoviesPage />);
    expect(screen.getByText("tryb movies")).toBeInTheDocument();
    expect(moviesMetadata.alternates?.canonical).toBe("/movies");
    render(<GamesPage />);
    expect(screen.getByText("tryb games")).toBeInTheDocument();
    expect(gamesMetadata.alternates?.canonical).toBe("/games");
  });

  it("sets the language, theme script and metadata", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>treść</p>
      </RootLayout>,
    );
    expect(html).toContain('lang="pl"');
    expect(html).toContain('data-theme="dark"');
    expect(html).toContain("pojednej:v1:settings");
    expect(html).toContain("treść");
    expect(metadata.openGraph).toMatchObject({ locale: "pl_PL", siteName: "pojednej.com" });
    expect(viewport.viewportFit).toBe("cover");
  });
});
