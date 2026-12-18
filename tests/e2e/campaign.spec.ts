import { expect, test } from "@playwright/test";
import { dismissIntros, startFirstLevel } from "./helpers";

test("clear level 1, earn stars, unlock level 2", async ({ page }) => {
  test.setTimeout(240000);
  await page.addInitScript(() => {
    if (!localStorage.getItem("codetd.backup")) localStorage.setItem("codetd.backup", JSON.stringify({ clears: 2, safariWarned: false }));
  });
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });

  await expect(page.getByTestId("node-l2")).toBeDisabled();
  await page.screenshot({ path: "test-results/campaign-map.png" });
  await startFirstLevel(page);
  await expect(page.getByTestId("hud-level")).toHaveText("FIRST LIGHT");

  const canvas = page.locator("#game");
  for (const pos of [{ x: 250, y: 230 }, { x: 380, y: 400 }, { x: 520, y: 380 }]) {
    await page.getByTestId("card-gunner").click();
    await canvas.click({ position: pos });
  }
  await page.getByTestId("speed-3").click();
  await page.getByTestId("btn-auto").click();
  await page.getByTestId("btn-start").click();

  await expect(page.getByTestId("win")).toBeVisible({ timeout: 200000 });
  await expect(page.locator(".result-star.on")).not.toHaveCount(0);
  // Third clear since the last export: the win screen asks for a backup.
  await expect(page.getByTestId("btn-backup")).toBeVisible();
  await page.screenshot({ path: "test-results/win-backup.png" });
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("btn-backup").click()]);
  expect(download.suggestedFilename()).toMatch(/^turret-py-save-/);
  await expect(page.getByTestId("btn-backup")).toHaveText("✓ SAVE EXPORTED");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("codetd.backup") ?? "{}").clears)).toBe(0);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "test-results/campaign-win.png" });

  await page.getByTestId("btn-next").click();
  await expect(page.getByTestId("intro")).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "test-results/campaign-intro.png" });
  await dismissIntros(page);
  await expect(page.getByTestId("hud-level")).toHaveText("SCAV RUN");

  await page.getByTestId("btn-menu").click();
  await page.getByTestId("btn-play").click();
  await expect(page.getByTestId("node-l2")).toBeEnabled();
  await expect(page.getByTestId("node-l1").locator(".star.on")).not.toHaveCount(0);
});
