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

test("FIX-02: history rows stay inside the sidebar and the result is not clipped", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await page.keyboard.type("123456789*987654321+123456789*987654321"); // 39 characters
  await page.keyboard.press("Enter");
  const row = page.locator(".history-list li").first();
  await expect(row).toContainText("=");
  const { rowRight, contentRight } = await page.evaluate(() => {
    const sidebar = document.querySelector(".sidebar");
    const box = sidebar.getBoundingClientRect();
    const style = getComputedStyle(sidebar);
    return {
      rowRight: document.querySelector(".history-list li").getBoundingClientRect().right,
      contentRight: box.right - parseFloat(style.paddingRight),
    };
  });
  expect(rowRight).toBeLessThanOrEqual(contentRight + 0.5);
  const clipped = await row.locator("strong").evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(clipped).toBe(false);
});

test("FIX-04: side by side, the chat panel is as tall as the calculator; on a phone it keeps its own height", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();
  const height = (selector) => page.locator(selector).evaluate((el) => el.getBoundingClientRect().height);
  // poll: web fonts and the first layout pass can still move things for a moment
  await expect.poll(async () => Math.abs((await height(".calculator-card")) - (await height(".chat-panel")))).toBeLessThanOrEqual(2);
  // the chat list took the extra room
  expect(await height(".chat-list")).toBeGreaterThan(360);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => height(".chat-list")).toBeLessThanOrEqual(360);
  expect(await height(".chat-list")).toBeGreaterThanOrEqual(200);
});

test("FIX-07: a history row's tooltip shows the same symbols as the row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await page.keyboard.type("6*7/3");
  await page.keyboard.press("Enter");
  const expression = page.locator(".history-list li span").first();
  await expect(expression).toHaveText("6×7÷3");
  await expect(expression).toHaveAttribute("title", "6×7÷3");
});

test("FIX-08: the calculator card keeps its height whatever is typed", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  const output = page.getByLabel("Calculator display");
  await expect(output).toHaveText("0");
  const cardHeight = () => page.locator(".calculator-card").evaluate((el) => el.getBoundingClientRect().height);
  await page.evaluate(() => document.fonts.ready);
  const empty = await cardHeight();

  await page.keyboard.type("12+3"); // the preview line shows "= 15"
  await expect(page.locator(".expression-preview")).toHaveText("= 15");
  expect(Math.abs((await cardHeight()) - empty)).toBeLessThanOrEqual(1);

  await page.keyboard.press("Escape");
  await page.keyboard.type("1234567890".repeat(6)); // the font steps down to "small"
  await expect(output).toHaveAttribute("data-size", "small");
  expect(Math.abs((await cardHeight()) - empty)).toBeLessThanOrEqual(1);
});
