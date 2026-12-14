import { expect, test } from "@playwright/test";

test("calculates with the keyboard and records the result", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.type("6*7");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("button", { name: "Clear" })).toBeVisible();
  await expect(page.locator(".history-list li")).toContainText("6×7");
  await expect(page.locator(".history-list li")).toContainText("42");
  await expect(page.getByLabel("Calculator display")).toHaveText("42");
});

test("supports percent and sign toggle, and keeps history after reload", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.type("200*10");
  await page.getByRole("button", { name: "%" }).click();
  await page.getByRole("button", { name: "=" }).click();
  await expect(page.getByLabel("Calculator display")).toHaveText("20");

  await page.getByRole("button", { name: "±" }).click();
  await expect(page.getByLabel("Calculator display")).toHaveText("-20");

  await page.reload();
  await expect(page.locator(".history-list li")).toContainText("200×10%");
});

test("shows a divide-by-zero error and recovers", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "8" }).click();
  await page.getByRole("button", { name: "÷" }).click();
  await page.getByRole("button", { name: "0" }).click();
  await page.getByRole("button", { name: "=" }).click();

  await expect(page.getByRole("alert")).toHaveText(/cannot divide by zero/i);

  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Calculator display")).toHaveText("0");
});

test("typing shows a live result preview, not the Ready hint", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.type("12+3");
  await expect(page.locator(".display")).toContainText("= 15");
  await expect(page.locator(".display")).not.toContainText("Ready to calculate");
  await page.keyboard.type("+");
  await expect(page.locator(".display")).not.toContainText("=");
  await expect(page.getByLabel("Calculator display")).toHaveText("12+3+");
  await expect(page.locator(".history-list li")).toHaveCount(0); // a preview never adds to the history
});

test("an empty display has no hint text (the status line already says Ready)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("status", { name: "Ready status" })).toContainText("Ready to calculate");
  await expect(page.locator(".display")).not.toContainText("Ready to calculate");
});
