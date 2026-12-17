import { expect, type Page } from "@playwright/test";

/** A fresh browser gets the first-launch welcome over the world map. */
export async function skipWelcome(page: Page): Promise<void> {
  await page.getByTestId("welcome-skip").click();
  await expect(page.getByTestId("welcome")).toBeHidden();
}

/** From the world map: start level 1 and dismiss intro cards (and the welcome on a first launch). */
export async function startFirstLevel(page: Page): Promise<void> {
  if (await page.getByTestId("welcome").isVisible()) await skipWelcome(page);
  await expect(page.getByTestId("world-map")).toBeVisible();
  await page.getByTestId("btn-play-level").click();
  await expect(page.getByTestId("world-map")).toBeHidden();
  await dismissIntros(page);
}

export async function dismissIntros(page: Page): Promise<void> {
  const intro = page.getByTestId("intro");
  while (await intro.isVisible()) await page.getByTestId("intro-ok").click();
}
