import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import GamesPage, { metadata as gamesMetadata } from "./games/page";
import RootLayout, { metadata, viewport } from "./layout";
import Home from "./page";

vi.mock("next/font/google", () => ({
  Big_Shoulders: () => ({ variable: "font-marquee" }),
  Atkinson_Hyperlegible_Next: () => ({ variable: "font-body" }),
  Bricolage_Grotesque: () => ({ className: "font-brand" }),
}));

vi.mock("@/components/AppShell", () => ({
  DailyPage: ({ mode }: { mode: string }) => <p>tryb {mode}</p>,
}));

vi.mock("@/components/ConvexClientProvider", () => ({
  ConvexClientProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe("pages", () => {
  it("renders the movies and games modes", () => {
    render(<Home />);
    expect(screen.getByText("tryb movies")).toBeInTheDocument();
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
