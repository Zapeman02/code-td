import { expect, test } from "@playwright/test";
import { skipWelcome, startFirstLevel } from "./helpers";

const CODE = 'def action(turret, enemies):\n    if enemies:\n        return fire(enemies[0])\n    return scan(Scan.hold, angle=0, width=60)\n';

test("save survives reload", async ({ page }) => {
  test.setTimeout(150000);
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });
  await expect(page.getByTestId("world-map")).toBeVisible();
  await skipWelcome(page);
  await page.getByTestId("btn-world-menu").click();
  await expect(page.getByTestId("btn-continue")).toHaveCount(0);
  await page.getByTestId("btn-play").click();
  await startFirstLevel(page);
  await expect(page.getByTestId("menu")).toBeHidden();

  await page.getByTestId("card-gunner").click();
  await page.locator("#game").click({ position: { x: 250, y: 230 } });
  await page.locator("#game").click({ position: { x: 250, y: 230 } });
  await page.getByTestId("btn-edit").click();
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(CODE);
  await expect(page.getByTestId("term-status")).toHaveText("READY");
  await page.getByTestId("term-deploy").click();
  await expect(page.getByTestId("term-deploy")).toBeDisabled();
  await page.waitForTimeout(500);
  const before = await page.getByTestId("hud-water").textContent();

  await page.reload();
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });
  await page.getByTestId("btn-world-menu").click();
  await expect(page.getByTestId("btn-continue")).toContainText("CONTINUE · FIRST LIGHT · WAVE 1");
  await page.screenshot({ path: "test-results/menu-continue.png" });
  await page.getByTestId("btn-continue").click();
  await expect(page.getByTestId("hud-water")).toHaveText(before ?? "");

  await page.locator("#game").click({ position: { x: 250, y: 230 } });
  await page.getByTestId("btn-edit").click();
  await expect(page.locator(".cm-content")).toContainText("scan(Scan.hold, angle=0, width=60)");
});
