import { expect, test } from "@playwright/test";

const firstNumber = (page) => page.getByLabel("First number", { exact: true });
const secondNumber = (page) => page.getByLabel("Second number", { exact: true });
const saveButton = (page) => page.getByRole("button", { name: "Save calculation" });

test("full CRUD flow from the UI, ending in the empty state", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();

  // Create
  await firstNumber(page).fill("12");
  await page.getByLabel("Operation", { exact: true }).selectOption("multiply");
  await secondNumber(page).fill("3");
  await saveButton(page).click();
  const row = page.locator(".saved-row");
  await expect(row).toContainText("12 × 3 = 36");

  // The new item survives a reload (it lives in the backend DB)
  await page.reload();
  await expect(row).toContainText("12 × 3 = 36");

  // Validation error is shown next to the field
  await firstNumber(page).fill("5");
  await page.getByLabel("Operation", { exact: true }).selectOption("divide");
  await secondNumber(page).fill("0");
  await saveButton(page).click();
  await expect(page.getByText("cannot divide by zero")).toBeVisible();
  await expect(row).toHaveCount(1);

  // Edit (only b changes)
  await page.getByRole("button", { name: /^Edit 12/ }).click();
  await page.getByLabel("Edit second number").fill("4");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(row).toContainText("12 × 4 = 48");

  // Delete with the inline confirmation
  await page.getByRole("button", { name: /^Delete 12/ }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();
});

test("API failure shows an error and Retry; the form keeps its values", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();

  await page.route("**/api/**", (route) => route.abort());
  await firstNumber(page).fill("7");
  await secondNumber(page).fill("8");
  await saveButton(page).click();

  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Can't reach the server");
  await expect(firstNumber(page)).toHaveValue("7");
  await expect(secondNumber(page)).toHaveValue("8");

  await page.unroute("**/api/**");
  await alert.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator(".saved-row")).toContainText("7 + 8 = 15");
  await expect(page.getByRole("alert")).toHaveCount(0);

  // Clean up so later tests start from an empty database
  await page.getByRole("button", { name: /^Delete 7/ }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();
});

test("list load failure shows an error with Retry", async ({ page }) => {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Can't reach the server");
  await page.unroute("**/api/**");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();
});

test("loading state shows 4 skeleton rows while the list is fetched", async ({ page }) => {
  await page.route("**/api/calculations", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });
  await page.goto("/");
  await expect(page.getByTestId("skeleton-row")).toHaveCount(4);
  await expect(page.locator('[aria-busy="true"]')).toBeVisible();
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();
  await expect(page.getByTestId("skeleton-row")).toHaveCount(0);
});
