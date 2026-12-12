import { expect, test } from "@playwright/test";

test("stress mode keeps sim and render within budget", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/?stress=1");
  await expect(page.locator("#loading")).toBeHidden({ timeout: 45000 });
  await page.keyboard.press("F3");
  const debug = page.getByTestId("debug");
  await expect(debug).toBeVisible();
  await page.waitForTimeout(10000);
  const fps = Number(await debug.getAttribute("data-fps"));
  const simMs = Number(await debug.getAttribute("data-sim-ms"));
  console.log(`PERF fps=${fps} simMs=${simMs} overlay="${await debug.textContent()}"`);
  expect(simMs).toBeLessThan(12);
  expect(fps).toBeGreaterThan(30);
});
