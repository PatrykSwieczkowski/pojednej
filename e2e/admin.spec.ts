import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const password = process.env.ADMIN_PASSWORD;

test("sends visitors without a session to the login page", async ({ page }) => {
  await page.goto("/admin/puzzles/games");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fpuzzles%2Fgames$/);
  await page.getByLabel("Hasło").fill("to-nie-jest-haslo");
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page.getByText("Nieprawidłowe hasło.")).toBeVisible();
});

test("signs in, shows the schedule and passes the accessibility audit", async ({ page }) => {
  test.skip(!password, "ADMIN_PASSWORD is not set");
  await page.goto("/admin/login?next=/admin/titles/movies");
  await page.getByLabel("Hasło").fill(password!);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/admin\/titles\/movies$/);
  await page.getByLabel("Szukaj tytułu").fill("matrix");
  await expect(page.getByRole("cell", { name: "Matrix", exact: true })).toBeVisible();

  await page.goto("/admin");
  await expect(page.getByText("Tytuły w bazie").first()).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  await page.goto("/admin/puzzles/movies/new");
  await expect(page.getByText("Kadry").first()).toBeVisible();
  const editor = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(editor.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
});
