import { expect, test } from "@playwright/test";

test("home page renders the app name", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/LabelWise/);
  await expect(page.getByRole("heading", { level: 1, name: "LabelWise" })).toBeVisible();
});
