import { expect, test } from "@playwright/test";

const WIDTHS = [
  { name: "390", width: 390, height: 844 },
  { name: "768", width: 768, height: 1024 },
  { name: "1280", width: 1280, height: 800 },
];

// Desktop project only: this test sets its own viewport sizes.
test.skip(({ isMobile }) => isMobile, "uses its own viewports");

for (const { name, width, height } of WIDTHS) {
  test(`no horizontal overflow at ${name}px, X-ray on and off`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByText("No saved calculations yet.")).toBeVisible();
    for (const xray of [false, true]) {
      if (xray) await page.getByRole("button", { name: "X-ray mode" }).click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
    // Reset the persisted toggle so later tests start with X-ray off
    await page.evaluate(() => localStorage.removeItem("calculator-xray"));
  });
}

test("rail and sidebar reach the bottom of a short window; History heading stays on one line", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 }); // shorter than the content, so the page scrolls
  await page.goto("/");
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();
  const { page: pageHeight, rail, sidebar } = await page.evaluate(() => ({
    page: document.documentElement.scrollHeight,
    rail: document.querySelector(".rail").getBoundingClientRect().height,
    sidebar: document.querySelector(".sidebar").getBoundingClientRect().height,
  }));
  expect(pageHeight).toBeGreaterThan(500);
  expect(rail).toBeGreaterThanOrEqual(pageHeight - 1);
  expect(sidebar).toBeGreaterThanOrEqual(pageHeight - 1);
  const status = page.getByRole("region", { name: "Service status" });
  await status.scrollIntoViewIfNeeded();
  await expect(status).toBeInViewport({ ratio: 1 }); // the Status card is never cut off
  const headingHeight = await page.getByRole("heading", { name: "History", exact: true }).evaluate((el) => el.getBoundingClientRect().height);
  expect(headingHeight).toBeLessThan(24);
});

test("touch targets are at least 44px on a phone-sized screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ media: "screen" });
  await page.goto("/");
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();
  const small = await page.evaluate(() =>
    [...document.querySelectorAll("button, input:not([type=checkbox]), select, summary")]
      .map((el) => ({ name: el.getAttribute("aria-label") || el.textContent.trim().slice(0, 30), box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.height < 44 || box.width < 44))
      .map(({ name, box }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`),
  );
  expect(small).toEqual([]);
});

// Screenshots for the docs: SCREENSHOTS=1 npx playwright test responsive -g screenshots
test("screenshots", async ({ page }) => {
  test.skip(!process.env.SCREENSHOTS, "set SCREENSHOTS=1 to write docs/screenshots");
  await page.route("**/api/ai/parse", (route) => route.continue());
  for (const { name, width, height } of WIDTHS) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => localStorage.clear()); // fresh history and draft for a clean picture
    await page.reload();
    await page.keyboard.press("Escape"); // start from a clear display
    await page.getByLabel("Your question").fill("what is 15% of 80");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(page.getByText("15% of 80 = 0.15 × 80 = 12")).toBeVisible();
    await page.locator("body").click({ position: { x: 1, y: 1 } }); // leave the input so keys reach the calculator
    await page.keyboard.type("6*7");
    await page.keyboard.press("Enter");
    await page.screenshot({ path: `../docs/screenshots/redesign-${name}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: "X-ray mode" }).click();
  await page.screenshot({ path: "../docs/screenshots/redesign-xray.png", fullPage: true });
  await page.evaluate(() => localStorage.removeItem("calculator-xray"));
});
