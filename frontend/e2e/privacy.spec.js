import { expect, test } from "@playwright/test";

// Saved calculations belong to one browser: a second browser (a new context = new localStorage) must not see them.

test("two browsers do not see each other's saved calculations", async ({ browser }) => {
  const contextA = await browser.newContext();
  const pageA = await contextA.newPage();
  await pageA.goto("/");
  await expect(pageA.getByText("No saved calculations yet.")).toBeVisible();
  await pageA.getByLabel("First number", { exact: true }).fill("21");
  await pageA.getByLabel("Operation", { exact: true }).selectOption("multiply");
  await pageA.getByLabel("Second number", { exact: true }).fill("2");
  await pageA.getByRole("button", { name: "Save calculation" }).click();
  await expect(pageA.locator(".saved-row")).toContainText("21 × 2 = 42");

  // A different browser: its own id, so an empty list.
  const contextB = await browser.newContext();
  const pageB = await contextB.newPage();
  await pageB.goto("/");
  await expect(pageB.getByText("No saved calculations yet.")).toBeVisible();
  await expect(pageB.locator(".saved-row")).toHaveCount(0);

  // A still has its row after a reload (same localStorage id).
  await pageA.reload();
  await expect(pageA.locator(".saved-row")).toContainText("21 × 2 = 42");

  await contextA.close();
  await contextB.close();
});

test("the Saved panel tells the user the calculations belong to this browser", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Saved calculations belong to this browser.")).toBeVisible();
});
