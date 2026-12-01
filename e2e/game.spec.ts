import { expect, test } from "@playwright/test";
import { isReleased } from "../lib/modes";
import { exact, guess, openGame, revealAnswer, skip, skipHelp } from "./helpers";

test("shows how to play on the first visit only", async ({ page }) => {
  await page.goto("/movies");
  const dialog = page.getByRole("dialog", { name: "Jak grać" });
  await expect(dialog).toBeVisible();
  await page.getByRole("button", { name: "Zaczynam" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.locator("figure img").first()).toBeVisible();
  await expect(dialog).toBeHidden();
});

test("reveals frames after skips and wrong answers and keeps the game after a reload", async ({ page, browser }) => {
  const answer = await revealAnswer(browser, "/movies");
  const wrong =
    answer === "Seksmisja"
      ? { query: "mis", label: "Miś (1981)", option: exact("Miś") }
      : { query: "seksmisia", label: "Seksmisja (1984)", option: exact("Seksmisja") };
  await skipHelp(page);
  await openGame(page);
  await expect(page.getByRole("button", { name: "Kadr 2 jeszcze zakryty" })).toBeDisabled();
  await skip(page);
  await expect(page.getByRole("button", { name: "Pokaż kadr 2" })).toHaveAttribute("aria-pressed", "true");
  await guess(page, wrong.query, wrong.option);
  await expect(page.getByText(wrong.label)).toBeVisible();
  await expect(page.getByRole("button", { name: "Pokaż kadr 3" })).toBeVisible();
  await page.getByRole("button", { name: "Pokaż kadr 1" }).click();
  await expect(page.getByAltText("Kadr z filmu, kadr 1 z 6")).toBeVisible();
  await page.reload();
  await expect(page.getByText(wrong.label)).toBeVisible();
  await expect(page.getByText("pominięte", { exact: true })).toBeVisible();
});

test("loses after six skips, then wins with the revealed title in a fresh browser", async ({ page, browser }) => {
  await skipHelp(page);
  await openGame(page, "/games");
  await skip(page, 6);
  await expect(page.getByText("KONIEC SESJI")).toBeVisible();
  const title = (await page.getByRole("heading", { level: 2 }).first().textContent())?.trim() ?? "";
  expect(title.length).toBeGreaterThan(0);
  await expect(page.getByRole("timer")).toBeVisible();

  const context = await browser.newContext();
  const fresh = await context.newPage();
  await skipHelp(fresh);
  await openGame(fresh, "/games");
  await guess(fresh, title, exact(title));
  await expect(fresh.getByText("WYGRANA")).toBeVisible();
  await expect(fresh.getByText("Trafione w 1. próbie")).toBeVisible();
  await fresh.getByRole("button", { name: "Statystyki" }).last().click();
  await expect(fresh.getByRole("dialog", { name: "Statystyki: Gry" })).toContainText("100%");
  await context.close();
});

test("keeps the answer field on screen on phones", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "only for phones");
  await skipHelp(page);
  await openGame(page);
  const input = page.getByRole("combobox");
  await input.focus();
  const box = await input.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box).not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(viewport.width);
});

test("supports the keyboard in suggestions", async ({ page }) => {
  await skipHelp(page);
  await openGame(page);
  const input = page.getByRole("combobox");
  await input.fill("ojciec chrzestny");
  await input.press("ArrowDown");
  await expect(page.getByRole("option").nth(1)).toHaveAttribute("aria-selected", "true");
  await input.press("Escape");
  await expect(page.getByRole("listbox")).toBeHidden();
});

test("copies the result", async ({ page, context }, info) => {
  test.skip(info.project.name !== "desktop", "clipboard permission is set up for desktop Chrome");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await skipHelp(page);
  await openGame(page);
  await skip(page, 6);
  await page.getByRole("button", { name: /^(Kopiuj|Udostępnij) wynik$/ }).click();
  await expect(page.getByRole("button", { name: "Skopiowano" })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.replace(/\r/g, "")).toMatch(/^pojednej\.com 🎬 #\d+\n⬜ ⬜ ⬜ ⬜ ⬜ ⬜$/);
});

test("fits the whole game on one screen without scrolling", async ({ page }) => {
  await skipHelp(page);
  for (const path of ["/movies", "/games"]) {
    await openGame(page, path);
    const fits = () =>
      page.evaluate(() => ({
        overflow: document.documentElement.scrollHeight - window.innerHeight,
        stripAboveBar:
          document.querySelector(".cinema-strip")!.getBoundingClientRect().bottom <=
          document.querySelector('[class*="answer-bar"]')!.getBoundingClientRect().top,
      }));
    expect(await fits()).toEqual({ overflow: 0, stripAboveBar: true });
    await skip(page, 6);
    await expect(page.getByRole("button", { name: /^(Kopiuj|Udostępnij) wynik$/ })).toBeVisible();
    expect(await fits()).toEqual({ overflow: 0, stripAboveBar: true });
    await page.evaluate(() => localStorage.clear());
    await page.addInitScript(() => localStorage.setItem("pojednej:v1:help", JSON.stringify({ seen: true })));
  }
});

test("the logo leads to a dashboard with both puzzles and today's result", async ({ page }) => {
  await skipHelp(page);
  await openGame(page, "/movies");
  await skip(page, 6);
  await expect(page.getByText("KONIEC SEANSU")).toBeVisible();
  await page.getByRole("link", { name: "pojednej.com, strona główna" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("region", { name: "Więcej gier z filmami" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Zobacz wynik: Filmy" })).toBeVisible();
  await page.getByRole("link", { name: "Zagraj: Gry" }).click();
  await expect(page).toHaveURL(/\/games$/);
  await expect(page.locator("figure img").first()).toBeVisible();
});

test("music stays closed with a soon tile until it is released", async ({ page }) => {
  test.skip(isReleased("music"), "music is released");
  await skipHelp(page);
  await page.goto("/music");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("article", { name: "Muzyka: wkrótce" })).toContainText("Soon");
  await page.goto("/archive/music");
  await expect(page).toHaveURL(/\/$/);
});

test("music reveals one more lyric line after each skip and shows the song with its artist", async ({ page }) => {
  test.skip(!isReleased("music"), "music is not released yet");
  await skipHelp(page);
  await page.goto("/music");
  const lines = page.locator(".lyrics-sheet li.animate-row");
  await expect(lines).toHaveCount(1);
  await skip(page, 2);
  await expect(lines).toHaveCount(3);
  await skip(page, 4);
  await expect(page.getByText("KONIEC UTWORU")).toBeVisible();
  await expect(lines).toHaveCount(6);
  await expect(page.getByRole("heading", { level: 2 }).first()).not.toHaveText("");
  const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(overflow).toBe(0);
});

for (const [path, heading, full, fullStart] of [
  ["/movies/cast", "Obsada", 8, 3],
  ["/movies/plot", "Fabuła", 7, 2],
] as const) {
  test(`${path} rolls one more clue on the cinema screen after each skip`, async ({ page }) => {
    await skipHelp(page);
    await page.goto(path);
    await expect(page.locator(".credits-heading")).toContainText(heading);
    const total = Number(await page.locator(".credits").getAttribute("data-total"));
    const start = total >= full ? fullStart : 1;
    const lines = page.locator(".credits li.credits-line");
    await expect(lines).toHaveCount(start);
    await skip(page, 2);
    await expect(lines).toHaveCount(start + 2);
    await skip(page, 4);
    await expect(lines).toHaveCount(total);
    await expect(page.getByRole("dialog", { name: "Tym razem nie wyszło" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBe(0);
  });
}

test("after the last attempt a summary points to the next puzzle and the archive", async ({ page }) => {
  await skipHelp(page);
  await openGame(page, "/movies");
  await skip(page, 6);
  const summary = page.getByRole("dialog", { name: "Tym razem nie wyszło" });
  await expect(summary).toBeVisible();
  await expect(summary.getByRole("link", { name: "Zagraj teraz: Obsada" })).toBeVisible();
  await expect(summary.getByRole("link", { name: /Nadrób zaległe w archiwum/ })).toHaveAttribute(
    "href",
    "/archive/movies",
  );
  await summary.getByRole("button", { name: "Wróć do zagadki" }).click();
  await expect(summary).toBeHidden();
  await expect(page.getByRole("button", { name: /^(Kopiuj|Udostępnij) wynik$/ })).toBeVisible();
  await page.getByRole("link", { name: "pojednej.com, strona główna" }).click();
  await page.getByRole("link", { name: "Zobacz wynik: Filmy" }).click();
  await expect(page.getByRole("dialog", { name: "Tym razem nie wyszło" })).toBeVisible();
});
