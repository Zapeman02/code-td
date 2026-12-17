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
  await expect(page.getByTestId("hud-water")).toHaveText("250");

  await page.keyboard.press("3");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("hud-wave")).toContainText("WAVE 01");
  await expect
    .poll(async () => Number(await page.getByTestId("hud-water").textContent()), { timeout: 60000 })
    .toBeGreaterThan(250 + 101);

  await page.screenshot({ path: "test-results/phase3.png" });
});
