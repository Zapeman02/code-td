import { expect, test } from "@playwright/test";
import { dismissIntros, skipWelcome } from "./helpers";

test("tutorial walks through building, coding and starting a wave", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });
  // First launch offers the tutorial.
  await page.screenshot({ path: "test-results/welcome.png" });
  await page.getByTestId("welcome-tutorial").click();
  await dismissIntros(page);

  const tut = page.getByTestId("tutorial");
  const next = page.getByTestId("tut-next");
  await expect(tut).toContainText("WELCOME");
  await next.click();
  await expect(tut).toContainText("BASE HP AND WATER");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "test-results/tutorial-hud.png" });
  await next.click();

  await expect(tut).toContainText("PICK A TURRET");
  await expect(next).toBeHidden();
  await page.getByTestId("card-gunner").click();
  await expect(tut).toContainText("BUILD IT");
  await page.locator("#game").click({ position: { x: 250, y: 230 } });
  await expect(tut).toContainText("SELECT IT");
  await page.locator("#game").click({ position: { x: 250, y: 230 } });
  await expect(tut).toContainText("TURRET PANEL");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "test-results/tutorial-panel.png" });
  await next.click();
  await page.getByTestId("btn-edit").click();
  await expect(tut).toContainText("YOUR CODE");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "test-results/tutorial-code.png" });
  await next.click();
  await expect(tut).toContainText("API LIST");
  await next.click();
  await expect(tut).toContainText("DEPLOY");
  await next.click();
  await page.getByTestId("term-cancel").click();
  await expect(tut).toContainText("START THE WAVE");
  await page.getByTestId("btn-start").click();
  await expect(tut).toContainText("GOOD LUCK");
  await next.click();
  await expect(tut).toBeHidden();
});

test("tutorial can be skipped", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });
  await skipWelcome(page);
  await page.getByTestId("btn-modes").click();
  await page.getByTestId("btn-world-tutorial").click();
  await dismissIntros(page);
  await page.getByTestId("tut-skip").click();
  await expect(page.getByTestId("tutorial")).toBeHidden();
  await expect(page.getByTestId("hud-level")).toHaveText("FIRST LIGHT");
});
