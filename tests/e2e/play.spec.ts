import { expect, test } from "@playwright/test";
import { startFirstLevel } from "./helpers";

test("place turrets, run wave 1, earn water", async ({ page }) => {
  test.setTimeout(150000);
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden({ timeout: 45000 });
  await startFirstLevel(page);
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);

  const canvas = page.locator("#game");
  await page.getByTestId("card-gunner").click();
  await canvas.click({ position: { x: 250, y: 230 } });
  await page.getByTestId("card-gunner").click();
  await canvas.click({ position: { x: 380, y: 400 } });
  await expect(page.getByTestId("hud-water")).toHaveText("150");

  // Later turrets show a padlock with the chapter that hands them out.
  await page.getByTestId("shop-next").click();
  await expect(page.getByTestId("card-lock-barricade")).toBeVisible();
  await expect(page.getByTestId("card-lock-barricade")).toHaveText("AREA 2");
  await page.screenshot({ path: "test-results/shop-locks.png" });
  await page.getByTestId("shop-prev").click();
  await expect(page.getByTestId("card-lock-gunner")).toBeHidden();

  await page.keyboard.press("3");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("hud-wave")).toContainText("WAVE 01");

  // The menu pauses the running wave; continue resumes it instead of reloading the save.
  await page.getByTestId("btn-menu").click();
  await expect(page.getByTestId("menu")).not.toHaveClass(/solid/);
  await expect(page.getByTestId("btn-continue")).toContainText("FIRST LIGHT · WAVE 1");
  await page.waitForTimeout(4000);
  await expect(page.getByTestId("hud-water")).toHaveText("150");
  await page.getByTestId("btn-continue").click();
  await expect(page.getByTestId("menu")).toBeHidden();
  await expect(page.getByTestId("hud-wave")).toContainText("WAVE 01 / 06 · INCOMING");
  await expect
    .poll(async () => Number(await page.getByTestId("hud-water").textContent()), { timeout: 60000 })
    .toBeGreaterThan(150 + 101);

  await page.screenshot({ path: "test-results/phase3.png" });
});
