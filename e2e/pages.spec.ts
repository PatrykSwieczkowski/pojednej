import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openGame, settle, skip, skipHelp } from "./helpers";

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect(summary).toEqual([]);
}

test("archive lets players replay an older puzzle without touching the streak", async ({ page }) => {
  await skipHelp(page);
  await page.goto("/archive/movies");
  await expect(page.getByRole("heading", { name: "Archiwum: Filmy" })).toBeVisible();
  const tickets = page.locator("main ul li a");
  await expect(tickets.first()).toBeVisible();
  test.skip((await tickets.count()) < 2, "archiwum ma tylko dzisiejszą zagadkę");
  await tickets.nth(1).click();
  await expect(page.getByRole("link", { name: "Wróć do archiwum" })).toBeVisible();
  await expect(page.locator("figure img").first()).toBeVisible();
  await skip(page, 6);
  await expect(page.getByText("KONIEC SEANSU")).toBeVisible();
  await page.getByRole("button", { name: "Statystyki" }).last().click();
  await expect(page.getByRole("dialog", { name: "Statystyki: Filmy" })).toContainText("Rozegrane");
  const played = await page.evaluate(() => JSON.parse(localStorage.getItem("pojednej:v1:stats:movies") ?? "{}").played);
  expect(played ?? 0).toBe(0);
});

test("unknown pages show the Polish 404", async ({ page }) => {
  for (const path of ["/archive/seriale", "/archive/movies/07"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { name: "Nie ma takiego seansu" })).toBeVisible();
  }
});

test("each mode shares its own link preview and the admin stays out of search engines", async ({ page, request }) => {
  for (const [path, image] of [
    ["/", /\/opengraph-image/],
    ["/movies", /\/movies\/opengraph-image/],
    ["/games", /\/games\/opengraph-image/],
    ["/archive/games", /\/archive\/games\/opengraph-image/],
  ] as const) {
    await page.goto(path);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", image);
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "pl_PL");
  }
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", /\/archive\/games$/);
  const preview = await request.get("/archive/games/opengraph-image");
  expect(preview.headers()["content-type"]).toBe("image/png");
  const home = await request.get("/");
  expect(home.headers()["x-frame-options"]).toBe("DENY");
  expect(home.headers()["x-content-type-options"]).toBe("nosniff");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect((await request.get("/favicon.ico")).status()).toBe(200);
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(
    expect.arrayContaining(["192x192", "512x512"]),
  );
});

const ready: Record<string, (page: Page) => Promise<void>> = {
  "/": (page) => expect(page.getByRole("timer")).not.toHaveText("--:--:--"),
  "/movies": (page) => expect(page.locator("figure img").first()).toBeVisible(),
  "/games": (page) => expect(page.locator("figure img").first()).toBeVisible(),
  "/music": (page) => expect(page.locator(".lyrics-sheet li.animate-row").first()).toBeVisible(),
  "/archive/movies": (page) => expect(page.locator("main ul li a").first()).toBeVisible(),
  "/admin/login": (page) => expect(page.getByLabel("Hasło")).toBeVisible(),
};

for (const [name, path] of [
  ["dashboard", "/"],
  ["movies", "/movies"],
  ["games", "/games"],
  ["music", "/music"],
  ["archive", "/archive/movies"],
  ["admin login", "/admin/login"],
] as const) {
  test(`${name} page passes the accessibility audit`, async ({ page }) => {
    await skipHelp(page);
    await settle(page);
    await page.goto(path);
    await ready[path](page);
    await expectAccessible(page);
  });
}

test("finished game and dialogs pass the accessibility audit in both themes", async ({ page }) => {
  await skipHelp(page);
  await settle(page);
  await openGame(page);
  await skip(page, 6);
  await expect(page.getByText("KONIEC SEANSU")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 }).first()).not.toHaveText("");
  await expectAccessible(page);
  await page.getByRole("button", { name: "Ustawienia" }).click();
  await page.getByText("Jasny").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Ustawienia" })).toBeHidden();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Jak grać" }).click();
  await expect(page.getByRole("dialog", { name: "Jak grać" })).toBeVisible();
  await expectAccessible(page);
});
