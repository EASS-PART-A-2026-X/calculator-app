import { expect, test } from "@playwright/test";

const question = (page) => page.getByLabel("Your question");

test("ask in words through the real stack, then save the answer", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();

  await question(page).fill("what is 15% of 80");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByText("15% of 80 = 0.15 × 80 = 12")).toBeVisible();

  await page.getByRole("button", { name: "Save", exact: true }).click();
  const row = page.locator(".saved-row");
  await expect(row).toContainText("0.15 × 80 = 12");
  await expect(page.getByText("Saved to your calculations.")).toBeVisible();

  // Clean up so other tests start from an empty database
  await page.getByRole("button", { name: /^Delete 0.15/ }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();
});

test("typing in the question field does not drive the calculator", async ({ page }) => {
  await page.goto("/");
  await question(page).click();
  await page.keyboard.type("divide 144 by 12");
  await expect(question(page)).toHaveValue("divide 144 by 12");
  await expect(page.getByLabel("Calculator display")).toHaveText("0");
});

test("text the AI cannot read shows its message, no Retry", async ({ page }) => {
  await page.goto("/");
  await question(page).fill("hello there");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("two numbers");
  await expect(page.getByRole("alert").getByRole("button", { name: "Retry" })).toHaveCount(0);
});

test("AI down: friendly message, text kept, Retry works, manual save still works", async ({ page }) => {
  await page.route("**/api/ai/parse", (route) =>
    route.fulfill({ status: 503, json: { detail: "AI assistant unavailable: down" } }),
  );
  await page.goto("/");
  await question(page).fill("divide 144 by 12");
  await page.getByRole("button", { name: "Ask", exact: true }).click();

  const alert = page.getByRole("alert");
  await expect(alert).toContainText("AI assistant unavailable, you can still save calculations manually");
  await expect(question(page)).toHaveValue("divide 144 by 12");

  // The manual form keeps working while the AI is down
  await page.getByLabel("First number", { exact: true }).fill("2");
  await page.getByLabel("Second number", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Save calculation" }).click();
  await expect(page.locator(".saved-row")).toContainText("2 + 2 = 4");
  await page.getByRole("button", { name: /^Delete 2/ }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();

  // AI comes back: Retry succeeds with the same text
  await page.unroute("**/api/ai/parse");
  await alert.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("144 ÷ 12 = 12")).toBeVisible();
});

test("Edit numbers copies the bot's reading into the create form", async ({ page }) => {
  await page.goto("/");
  await question(page).fill("divide 144 by 12");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByText("144 ÷ 12 = 12")).toBeVisible();

  await page.getByRole("button", { name: "Edit numbers" }).click();
  await expect(page.getByLabel("First number", { exact: true })).toHaveValue("144");
  await expect(page.getByLabel("Second number", { exact: true })).toHaveValue("12");
  await expect(page.getByLabel("First number", { exact: true })).toBeFocused();
});
