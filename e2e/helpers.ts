import { expect, type Page } from "@playwright/test";

export async function skipHelp(page: Page) {
  await page.addInitScript(() => localStorage.setItem("pojednej:v1:help", JSON.stringify({ seen: true })));
}

export async function openGame(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("figure img").first()).toBeVisible();
}

export async function skip(page: Page, times = 1) {
  for (let i = 0; i < times; i++) await page.getByRole("button", { name: "Pomiń kadr" }).click();
}

export async function guess(page: Page, query: string, option: RegExp) {
  const input = page.getByRole("combobox");
  await input.fill(query);
  await page.getByRole("option", { name: option }).first().click();
  await page.getByRole("button", { name: "Zgadnij" }).click();
}
