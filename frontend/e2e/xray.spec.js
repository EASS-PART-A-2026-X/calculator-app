import { expect, test } from "@playwright/test";

const inspector = (page) => page.getByRole("complementary", { name: "X-ray inspector" });

test("X-ray: toggle on shows the inspector, a Save appears in Network, toggle off hides it", async ({ page }) => {
  await page.goto("/");
  await expect(inspector(page)).toHaveCount(0); // zero cost while off

  const toggle = page.getByRole("button", { name: "X-ray mode" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(inspector(page)).toBeVisible();
  await expect(inspector(page)).toContainText("SavedCalculations");

  await page.getByLabel("First number", { exact: true }).fill("2");
  await page.getByLabel("Second number", { exact: true }).fill("3");
  await page.getByRole("button", { name: "Save calculation" }).click();
  await expect(inspector(page)).toContainText(/POST\s+\/api\/calculations\s+201/);
  await expect(inspector(page)).toContainText("calculation_created");

  // Clean up the row we created
  await page.getByRole("button", { name: /^Delete 2/ }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("No saved calculations yet.")).toBeVisible();

  await toggle.click();
  await expect(inspector(page)).toHaveCount(0);
});

test("X-ray: an AI outage shows a 503 in Network", async ({ page }) => {
  await page.route("**/api/ai/parse", (route) => route.fulfill({ status: 503, json: { detail: "AI assistant unavailable: down" } }));
  await page.goto("/");
  await page.getByRole("button", { name: "X-ray mode" }).click();
  await page.getByLabel("Your question").fill("divide 144 by 12");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(inspector(page)).toContainText(/POST\s+\/api\/ai\/parse\s+503/);
});

test("X-ray tag says \"1 item\" (singular) for a one-entry history", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "X-ray mode" }).click();
  await page.keyboard.type("6*7");
  await page.keyboard.press("Enter");
  await expect(inspector(page)).toContainText(/History\s+ready\s+1 item(?!s)/);
});
