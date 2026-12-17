import { expect, test } from "@playwright/test";
import { skipWelcome } from "./helpers";
import { DEFAULT_CODE } from "../../src/shared/codes";

const PRINT_CODE = DEFAULT_CODE.replace("def action(turret, enemies):\n", "def action(turret, enemies):\n    print(\"PING\", len(enemies))\n");

test("practice simulator: print console, pause, step and inspect", async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript((code) => {
    if (localStorage.getItem("codetd.progress")) return;
    localStorage.setItem("codetd.progress", JSON.stringify({ version: 1, stars: {}, codeByType: { gunner: code }, seen: [], tiers: {} }));
  }, PRINT_CODE);
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });

  await page.getByTestId("btn-modes").click();
  await page.getByTestId("btn-practice").click();
  await expect(page.getByTestId("practice-setup")).toBeVisible();
  await page.getByTestId("practice-tier-0-3").click();
  await page.getByTestId("practice-tier-1-2").click();
  await expect(page.getByTestId("practice-tier-0-1")).toHaveClass(/on/);
  await page.getByTestId("practice-more-fast").click();
  for (let i = 0; i < 10; i++) await page.getByTestId("practice-more-basic").click();
  await expect(page.getByTestId("practice-count-fast")).toHaveText("1");
  await page.getByTestId("btn-practice-start").click();

  await expect(page.getByTestId("practice-setup")).toBeHidden();
  await expect(page.getByTestId("hud-level")).toHaveText("PRACTICE");
  await page.getByTestId("btn-start").click();
  await expect(page.getByTestId("debug-console")).toContainText(/t\d+ PING \d/, { timeout: 20000 });
  await expect(page.getByTestId("debug-inspect")).toContainText("action(turret, enemies)");

  await page.getByTestId("btn-debug-pause").click();
  await expect(page.getByTestId("debug-tick")).toContainText("PAUSED");
  const tickOf = async () => Number((await page.getByTestId("debug-tick").textContent())?.match(/TICK (\d+)/)?.[1]);
  const before = await tickOf();
  await page.waitForTimeout(300);
  expect(await tickOf()).toBe(before);
  await page.getByTestId("btn-debug-step").click();
  await expect.poll(tickOf).toBe(before + 1);
  await page.screenshot({ path: "test-results/practice.png" });

  await page.getByTestId("btn-debug-pause").click();
  await expect(page.getByTestId("debug-tick")).not.toContainText("PAUSED");
});

test("wave report after a wave, hotkey list on ?", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });
  await skipWelcome(page);
  await page.getByTestId("btn-modes").click();
  await page.getByTestId("btn-practice").click();
  await page.getByTestId("btn-practice-start").click();
  await page.getByTestId("speed-3").click();
  await page.getByTestId("btn-start").click();
  await expect(page.getByTestId("wave-report")).toContainText("WAVE 1 REPORT", { timeout: 60000 });
  await expect(page.getByTestId("wave-report")).toContainText("SHOTS");
  await page.keyboard.press("Shift+Slash");
  await expect(page.getByTestId("hotkeys")).toBeVisible();
  await page.screenshot({ path: "test-results/wave-report.png" });
  await page.getByTestId("btn-hotkeys-close").click();
  await expect(page.getByTestId("hotkeys")).toBeHidden();
  await expect(page.getByTestId("wave-report")).toBeHidden({ timeout: 8000 });
});
