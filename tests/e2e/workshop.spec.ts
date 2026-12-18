import { expect, test } from "@playwright/test";
import { DEFAULT_CODE } from "../../src/shared/codes";
import { dismissIntros } from "./helpers";

const HOOK_CODE = `${DEFAULT_CODE}

def on_shotgun(turret, enemies):
    print("BOOM")
    return fire(enemies[0])
`;

test("unlock a tier in the workshop, buy it in a level, the hook runs", async ({ page }) => {
  test.setTimeout(300000);
  await page.addInitScript((code) => {
    if (localStorage.getItem("codetd.progress")) return;
    const all: [boolean, boolean, boolean] = [true, true, true];
    localStorage.setItem("codetd.progress", JSON.stringify({ version: 1, stars: { l1: all, l2: all }, codeByType: { gunner: code }, seen: [], tiers: {} }));
  }, HOOK_CODE);
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });

  await expect(page.getByTestId("btn-workshop")).toContainText("★6");
  await page.getByTestId("btn-workshop").click();
  await expect(page.getByTestId("workshop")).toBeVisible();
  await expect(page.getByTestId("ws-gunner-0-1")).toBeDisabled();
  await page.getByTestId("ws-gunner-0-0").click();
  await page.getByTestId("ws-gunner-0-1").click();
  await expect(page.getByTestId("workshop-stars")).toContainText("3 AVAILABLE");
  await expect(page.getByTestId("ws-cannon-0-1")).toContainText("UNLOCK TIER 1 FIRST");
  await expect(page.getByTestId("ws-lock-gunner")).toHaveCount(0);
  await page.getByTestId("ws-next").click();
  await expect(page.getByTestId("ws-lock-barricade")).toHaveText("AREA 2");
  await page.screenshot({ path: "test-results/workshop-locks.png" });
  await page.getByTestId("ws-prev").click();
  await page.screenshot({ path: "test-results/workshop.png" });

  await page.getByTestId("btn-workshop-back").click();
  await page.getByTestId("node-l2").click();
  await page.getByTestId("btn-play-level").click();
  await dismissIntros(page);

  const canvas = page.locator("#game");
  for (const pos of [{ x: 250, y: 230 }, { x: 150, y: 150 }, { x: 500, y: 150 }, { x: 300, y: 500 }, { x: 700, y: 300 }]) {
    await page.getByTestId("card-gunner").click();
    await canvas.click({ position: pos });
    await page.waitForTimeout(400);
    if ((await page.getByTestId("hud-water").textContent()) !== "550") {
      await page.keyboard.press("Escape");
      await canvas.click({ position: pos });
      break;
    }
    await page.keyboard.press("Escape");
  }
  await expect(page.getByTestId("turret-panel")).toBeVisible();
  await expect(page.getByTestId("btn-upgrade-1")).toContainText("UNLOCK IN THE WORKSHOP");
  await expect(page.getByTestId("btn-upgrade-1")).toBeDisabled();

  await page.getByTestId("btn-edit").click();
  await expect(page.locator(".cm-inactive-hook")).not.toHaveCount(0);
  await page.screenshot({ path: "test-results/hook-inactive.png" });
  await page.getByTestId("term-cancel").click();

  await page.getByTestId("btn-upgrade-0").click();
  await expect(page.getByTestId("btn-upgrade-0")).toContainText("SHOTGUN");
  // Level 2 starts too poor for the shotgun: earn it in the first waves.
  await page.getByTestId("speed-3").click();
  await page.getByTestId("btn-auto").click();
  await page.getByTestId("btn-start").click();
  await expect.poll(async () => Number(await page.getByTestId("hud-water").textContent()), { timeout: 150000 }).toBeGreaterThanOrEqual(350);
  await page.getByTestId("btn-upgrade-0").click();
  await expect(page.getByTestId("btn-upgrade-0")).toContainText("UNLOCK IN THE WORKSHOP");
  await page.screenshot({ path: "test-results/turret-panel.png" });

  await page.getByTestId("btn-edit").click();
  await expect(page.locator(".cm-line").first()).toBeVisible();
  await expect(page.locator(".cm-inactive-hook")).toHaveCount(0);
  await page.getByTestId("term-cancel").click();

  await expect(page.locator(".sidebar .log")).toContainText("BOOM", { timeout: 60000 });
});
