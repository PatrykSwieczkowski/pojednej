import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openGame, skip, skipHelp } from "./helpers";

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect(summary).toEqual([]);
}

test("archive lets players replay an older puzzle without touching the streak", async ({ page }) => {
  await skipHelp(page);
  await page.goto("/archive/movies");
  await expect(page.getByRole("heading", { name: "Archiwum: Filmy" })).toBeVisible();
  const older = page.locator("main ul li a").nth(1);
  await older.click();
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
  const response = await page.goto("/archive/seriale");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Nie ma takiego seansu" })).toBeVisible();
});

test("pages share a link preview and stay out of the admin in search engines", async ({ page, request }) => {
  await page.goto("/games");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/games\/opengraph-image/);
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "pl_PL");
  const image = await request.get("/opengraph-image");
  expect(image.headers()["content-type"]).toBe("image/png");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
});

for (const [name, path] of [
  ["movies", "/"],
  ["games", "/games"],
  ["archive", "/archive/movies"],
  ["admin login", "/admin/login"],
] as const) {
  test(`${name} page passes the accessibility audit`, async ({ page }) => {
    await skipHelp(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expectAccessible(page);
  });
}

test("finished game and dialogs pass the accessibility audit in both themes", async ({ page }) => {
  await skipHelp(page);
  await openGame(page);
  await skip(page, 6);
  await expect(page.getByText("KONIEC SEANSU")).toBeVisible();
  await page.waitForTimeout(800);
  await expectAccessible(page);
  await page.getByRole("button", { name: "Ustawienia" }).click();
  await page.getByText("Jasny").click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  await expectAccessible(page);
  await page.getByRole("button", { name: "Jak grać" }).click();
  await page.waitForTimeout(400);
  await expectAccessible(page);
});
