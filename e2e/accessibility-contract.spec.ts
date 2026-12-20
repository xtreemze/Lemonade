import { expect, test } from "@playwright/test";

const funnelDescription =
  /Audience .+ aware .+ ads .+ organic.+ willing .+ served .+ price rejects .+ stockouts .+(?:price tolerance|attention to signs)/u;

test.use({ reducedMotion: "reduce" });

test("keyboard focus follows the active phase through the daily loop", async ({ page }) => {
  await page.goto("./?play=1", { waitUntil: "domcontentloaded" });

  const main = page.getByRole("main");
  await expect(main).toHaveAttribute("data-view", "planning");

  const glasses = page.getByRole("slider", { name: /Glasses/u });
  await expect(glasses).toBeFocused();

  const exactGlasses = page.locator("#glasses-exact");
  const initialGlasses = Number(await glasses.inputValue());
  await glasses.press("ArrowRight");
  await expect(exactGlasses).toHaveValue(String(initialGlasses + 1));

  const sell = page.getByRole("button", { name: "Sell for the day" });
  await sell.focus();
  await page.keyboard.press("Enter");

  await expect(main).toHaveAttribute("data-view", "report");
  await expect(page.locator("#sell-button")).toBeHidden();

  const reportTitle = page.locator("#report-title");
  await expect(reportTitle).toBeFocused();
  await expect(reportTitle).toHaveAccessibleDescription(funnelDescription);
  const served = await page.locator("#report-funnel").innerText();
  const [sold] = (await reportTitle.innerText()).split(" ");
  expect(served).toContain(`${String(sold)} served`);

  await page.keyboard.press("Tab");
  const reviewHistory = page.getByRole("button", { name: "Review sales history" });
  await expect(reviewHistory).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(main).toHaveAttribute("data-view", "history");
  const history = page.locator(".report-explorer");
  await expect(history).toBeFocused();

  await page.keyboard.press("Tab");
  const metricTabs = page.getByRole("group", { name: "Report metric" }).getByRole("button");
  await expect(metricTabs.first()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(metricTabs.nth(1)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(metricTabs.nth(2)).toBeFocused();
  await page.keyboard.press("Tab");
  const nextDay = page.getByRole("button", { name: "Plan next day" });
  await expect(nextDay).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(main).toHaveAttribute("data-view", "planning");
  await expect(glasses).toBeFocused();
});

test("native reset dialog contains keyboard focus and restores it on cancel", async ({ page }) => {
  await page.goto("./?play=1", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("main")).toHaveAttribute("data-view", "planning");

  const runSummary = page.locator(".run-tools-summary");
  await runSummary.focus();
  await page.keyboard.press("Enter");

  const reset = page.getByRole("button", { name: "Reset run" });
  await reset.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Reset this run?" });
  await expect(dialog).toBeVisible();

  const keepRun = page.getByRole("button", { name: "Keep run" });
  await expect(keepRun).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(dialog.locator(":focus")).toHaveCount(1);

  await keepRun.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(reset).toBeFocused();
});
