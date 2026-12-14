import { expect, test } from "@playwright/test";

// Layout bugs (docs/FIXES.md). Desktop project only: each test sets its own viewport.
test.skip(({ isMobile }) => isMobile, "uses its own viewports");

const SIZES = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "390x844", width: 390, height: 844 },
];

for (const { name, width, height } of SIZES) {
  test(`FIX-01: a long expression does not resize the calculator card (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByLabel("Calculator display")).toHaveText("0");
    const card = page.locator(".calculator-card");
    const output = page.getByLabel("Calculator display");
    const emptyWidth = (await card.boundingBox()).width;
    const fontBefore = await output.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

    await page.keyboard.type("1234567890".repeat(6)); // 60 digits, ends in ...7890
    await expect(output).toHaveText(/7890$/);

    expect(Math.abs((await card.boundingBox()).width - emptyWidth)).toBeLessThanOrEqual(1);
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
    // The font got smaller, and the newest digits are scrolled into view
    expect(await output.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeLessThan(fontBefore);
    const atEnd = await output.evaluate((el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 1);
    expect(atEnd).toBe(true);
  });
}
