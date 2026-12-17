import { expect, type Page } from "@playwright/test";

/** From the main menu: open the world map, start level 1 and dismiss intro cards. */
export async function startFirstLevel(page: Page): Promise<void> {
  await page.getByTestId("btn-play").click();
  await expect(page.getByTestId("world-map")).toBeVisible();
  await page.getByTestId("btn-play-level").click();
  await expect(page.getByTestId("world-map")).toBeHidden();
  await dismissIntros(page);
}

export async function dismissIntros(page: Page): Promise<void> {
  const intro = page.getByTestId("intro");
  while (await intro.isVisible()) await page.getByTestId("intro-ok").click();
}
