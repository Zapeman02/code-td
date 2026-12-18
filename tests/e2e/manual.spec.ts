import { expect, test } from "@playwright/test";
import { startFirstLevel } from "./helpers";

test("API side list and manual", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });
  await startFirstLevel(page);

  await page.getByTestId("card-gunner").click();
  await page.locator("#game").click({ position: { x: 250, y: 230 } });
  await expect(page.getByTestId("hud-water")).toHaveText("350");
  await page.locator("#game").click({ position: { x: 250, y: 230 } });
  await page.getByTestId("btn-edit").click();
  await expect(page.getByTestId("terminal")).toBeVisible();

  await expect(page.getByTestId("ref-fire")).toBeVisible();
  await expect(page.getByTestId("ref-enemy.hp")).toHaveCount(0);
  await page.screenshot({ path: "test-results/phase7-terminal.png" });

  await page.getByTestId("ref-scan").click();
  await expect(page.getByTestId("manual")).toBeVisible();
  await expect(page.getByTestId("card-scan")).toBeInViewport();
  await page.getByTestId("manual-close").click();
  await expect(page.getByTestId("manual")).toBeHidden();
  await expect(page.getByTestId("terminal")).toBeVisible();

  await page.getByTestId("btn-more-info").click();
  await expect(page.getByTestId("manual-diagram")).toBeVisible();
  await page.screenshot({ path: "test-results/phase7-manual.png" });
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("manual")).toBeHidden();

  await page.getByTestId("btn-manual").click();
  await expect(page.getByTestId("card-enemy.hp")).toBeAttached();
  await expect(page.getByTestId("card-enemy.hp")).toContainText("UNLOCKS IN SCAV RUN");
  await expect(page.getByTestId("card-enemy.traits")).toContainText("UNLOCKS IN IRON COLUMN");

  // Scrolling marks the chapter in view.
  await expect(page.getByTestId("manual-nav-overview")).toHaveClass(/active/);
  await page.getByTestId("manual-nav-traits").click();
  await expect(page.getByTestId("manual-nav-traits")).toHaveClass(/active/);
  await expect(page.getByTestId("manual-nav-overview")).not.toHaveClass(/active/);
  await page.getByTestId("manual-nav-limits").click();
  await expect(page.getByTestId("manual-nav-limits")).toHaveClass(/active/);
  await expect(page.locator(".manual-nav-btn.active")).toHaveCount(1);
});
