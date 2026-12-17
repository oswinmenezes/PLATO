import { expect, test } from "@playwright/test";

test("signed-out student routes redirect before rendering guarded content", async ({ page }) => {
  for (const route of ["/student/interviews/new", "/student/planner"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: /log in/i })).toBeVisible();
  }
});

test("login page loads without a client-side exception", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  expect(errors).toEqual([]);
});
