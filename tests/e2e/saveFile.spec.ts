import { expect, test } from "@playwright/test";

test("export the save, lose it, import it back", async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    if (localStorage.getItem("codetd.seeded")) return;
    localStorage.setItem("codetd.seeded", "1");
    const all = [true, true, true];
    localStorage.setItem("codetd.progress", JSON.stringify({ version: 1, stars: { l1: all, l2: all }, codeByType: { gunner: "print('mine')" }, seen: [], tiers: {} }));
  });
  await page.goto("/");
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });
  const original = await page.evaluate(() => localStorage.getItem("codetd.progress"));

  await page.getByTestId("btn-world-menu").click();
  await page.getByTestId("btn-settings").click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("settings-export").click()]);
  expect(download.suggestedFilename()).toMatch(/^turret-py-save-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await download.path();

  await page.evaluate(() => localStorage.setItem("codetd.progress", JSON.stringify({ version: 1, stars: {}, codeByType: {}, seen: [], tiers: {} })));
  page.once("dialog", (d) => void d.dismiss());
  await page.getByTestId("settings-import-file").setInputFiles(file);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => localStorage.getItem("codetd.progress"))).not.toBe(original);
  page.once("dialog", (d) => void d.accept());
  await Promise.all([page.waitForEvent("load"), page.getByTestId("settings-import-file").setInputFiles(file)]);
  await expect(page.getByTestId("loading")).toBeHidden({ timeout: 45000 });
  expect(await page.evaluate(() => localStorage.getItem("codetd.progress"))).toBe(original);
  await expect(page.getByTestId("btn-workshop")).toContainText("★6");
});
