import { expect, test } from "@playwright/test";
import { dismissIntros } from "./helpers";

test("endless record shows on the map and stats page, beating it celebrates", async ({ page }) => {
  test.setTimeout(150000);
  await page.addInitScript(() => {
    if (localStorage.getItem("codetd.stats")) return;
    const all = [true, true, true];
    localStorage.setItem("codetd.progress", JSON.stringify({ version: 1, stars: { l1: all }, codeByType: {}, seen: [], tiers: {} }));
    localStorage.setItem("codetd.stats", JSON.stringify({ version: 1, kills: { basic: 42 }, shots: 50, misses: 8, wavesCleared: 3, leaks: 0, deploys: 0, defeats: 0, endlessBest: 1 }));
  });
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });

  await page.getByTestId("btn-world-menu").click();
  await expect(page.getByTestId("menu")).toHaveClass(/solid/);
  await page.getByTestId("btn-stats").click();
  await expect(page.getByTestId("stats")).toContainText("WAVE 1");
  await expect(page.getByTestId("stats")).toContainText("84%");
  await expect(page.getByTestId("stats")).toContainText("42");
  await page.screenshot({ path: "test-results/stats.png" });
  await page.getByTestId("stats-close").click();
  await page.getByTestId("btn-play").click();

  await page.getByTestId("btn-modes").click();
  await expect(page.getByTestId("btn-endless")).toContainText("BEST 1");
  await page.getByTestId("btn-endless").click();
  await dismissIntros(page);
  await expect(page.getByTestId("hud-best")).toHaveText("BEST 1");

  const canvas = page.locator("#game");
  for (const position of [{ x: 250, y: 230 }, { x: 380, y: 400 }]) {
    await page.getByTestId("card-gunner").click();
    await canvas.click({ position });
  }
  await page.keyboard.press("Escape");
  await page.getByTestId("speed-3").click();
  await page.getByTestId("btn-auto").click();
  await page.getByTestId("btn-start").click();

  await expect(page.getByTestId("highscore")).toBeVisible({ timeout: 90000 });
  await expect(page.getByTestId("highscore")).toContainText("OLD BEST 1");
  await page.screenshot({ path: "test-results/highscore.png" });
  // Auto start would begin wave 3 within a second if the game kept running behind the card.
  await page.waitForTimeout(2000);
  await expect(page.getByTestId("hud-wave")).toHaveText("WAVE 02 / ∞ · BUILD");
  await page.getByTestId("btn-record-continue").click();
  await expect(page.getByTestId("highscore")).toBeHidden();
  await expect(page.getByTestId("hud-best")).toHaveText("BEST 2");
  await expect(page.getByTestId("hud-wave")).toContainText("WAVE 03", { timeout: 15000 });
});
