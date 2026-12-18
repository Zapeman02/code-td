import { expect, test, type Page } from "@playwright/test";
import { startFirstLevel } from "./helpers";

const BAD_CODE = "def action(turret, enemies)\n    return wait(1)\n";
const GOOD_CODE =
  'def action(turret, enemies):\n    if enemies:\n        return fire(enemies[0])\n    return scan(Scan.hold, angle=0, width=60)\n';
const HP_CODE = "def action(turret, enemies):\n    if enemies:\n        e = enemies[0]\n        if e.hp > 1:\n            return fire(e)\n    return wait(1)\n";

const water = async (page: Page): Promise<number> => Number(await page.getByTestId("hud-water").textContent());

async function setCode(page: Page, code: string): Promise<void> {
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(code);
}

test("full UI loop", async ({ page }) => {
  test.setTimeout(150000);
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });
  await startFirstLevel(page);

  await page.getByTestId("card-gunner").click();
  await page.locator("#game").click({ position: { x: 250, y: 230 } });
  await expect(page.getByTestId("hud-water")).toHaveText("350");

  await page.locator("#game").click({ position: { x: 250, y: 230 } });
  await expect(page.getByTestId("turret-panel")).toBeVisible();
  await page.getByTestId("btn-edit").click();
  await expect(page.getByTestId("terminal")).toBeVisible();
  await expect(page.locator(".cm-content")).toContainText("def action(turret, enemies):");

  await setCode(page, BAD_CODE);
  await expect(page.getByTestId("term-status")).toContainText("ERROR", { timeout: 2000 });
  await expect(page.getByTestId("term-deploy")).toBeDisabled();
  await page.screenshot({ path: "test-results/phase4-terminal.png" });

  await setCode(page, GOOD_CODE);
  await expect(page.getByTestId("term-status")).toHaveText("READY");
  const costText = (await page.getByTestId("term-cost").textContent()) ?? "";
  const cost = Number(/= (\d+) WATER/.exec(costText)?.[1]);
  expect(cost).toBeGreaterThan(0);
  const before = await water(page);
  await page.getByTestId("term-deploy").click();
  await expect.poll(() => water(page)).toBe(before - cost);
  await expect(page.getByTestId("term-deploy")).toHaveText("DEPLOYED");

  await setCode(page, HP_CODE);
  await expect(page.getByTestId("term-errors")).toContainText("Health Sensor");

  await page.getByTestId("term-cancel").click();
  await expect(page.getByTestId("terminal")).toBeHidden();

  await page.getByTestId("btn-edit").click();
  await setCode(page, GOOD_CODE + "# saved\n");
  await expect(page.getByTestId("term-status")).toHaveText("READY");
  await page.getByTestId("term-save").click();
  await page.getByTestId("term-save-name").fill("test1");
  await page.getByTestId("term-save-ok").click();
  await setCode(page, BAD_CODE);
  await expect(page.getByTestId("term-status")).toContainText("ERROR");
  await page.getByTestId("term-history").click();
  await expect(page.getByTestId("archive")).toContainText("test1");
  await expect(page.getByTestId("archive")).toContainText("DEPLOY");
  await page.getByTestId("archive-compare").selectOption({ index: 1 });
  await expect(page.getByTestId("archive-diff").locator(".diff-add")).toContainText("# saved");
  await page.screenshot({ path: "test-results/history.png" });
  await page.getByTestId("archive-row-0").click();
  await page.getByTestId("archive-checkout").click();
  await expect(page.getByTestId("archive")).toBeHidden();
  await expect(page.locator(".cm-content")).toContainText("# saved");
  // ✕ deletes the loaded save from the archive; history keeps the version.
  await expect(page.getByTestId("term-archive")).toContainText("test1");
  page.once("dialog", (d) => void d.accept());
  await page.getByTestId("term-archive-delete").click();
  await expect(page.getByTestId("term-archive")).toContainText("ARCHIVE EMPTY");
  await expect(page.getByTestId("term-archive-delete")).toBeHidden();
  await page.getByTestId("term-history").click();
  await expect(page.getByTestId("archive")).toContainText("test1");
  await page.getByTestId("archive-close").click();
  await page.getByTestId("term-cancel").click();

  await page.getByTestId("speed-3").click();
  await page.getByTestId("btn-start").click();
  await expect(page.getByTestId("hud-wave")).toContainText("INCOMING");
  await expect(page.getByTestId("btn-start")).toBeDisabled();
  await page.getByTestId("btn-edit").click();
  await expect(page.getByTestId("term-locked")).toContainText("QUEUED");
  await expect(page.getByTestId("term-deploy")).toBeDisabled();
  await page.getByTestId("term-cancel").click();

  await page.waitForTimeout(4000);
  await page.screenshot({ path: "test-results/phase4-ui.png" });
});
