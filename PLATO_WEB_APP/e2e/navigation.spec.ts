import { expect, test } from "@playwright/test";

test("student navigation streams data without blocking on uncached requests", async ({ page, baseURL }) => {
  test.skip(baseURL !== "http://127.0.0.1:4317", "Run with playwright.navigation.config.ts and the local student fixture.");
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || /uncached data|instant navigation|hydration failed/i.test(message.text())) {
      errors.push(message.text().slice(0, 300));
    }
  });
  await page.goto("/login?next=/student/leaderboard");
  await page.locator('input[name="email"]').fill("student@example.test");
  await page.locator('input[name="password"]').fill("LocalTest123!");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("list", { name: "Leaderboard" })).toContainText("overall xp");
  for (const [label, value] of [["This week", "weekly xp"], ["Current streak", "weekly current_streak"], ["My college", "org current_streak"], ["Following", "following current_streak"]]) {
    await page.getByRole("tab", { name: label, exact: true }).click();
    await expect(page.getByRole("status", { name: "Loading rankings" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Leaderboard" })).toContainText(value);
  }
  await page.getByRole("tab", { name: "Longest streak", exact: true }).click();
  await expect(page.getByRole("list", { name: "Leaderboard" })).toContainText("following longest_streak");
  for (const name of ["DSA solved", "GitHub contributions", "GitHub stars"]) {
    const tab = page.getByRole("tab", { name, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Nobody here yet")).toBeVisible();
  }
  await page.locator('main a[href="/student/people"]:visible').click();
  await page.getByRole("link", { name: "Open Alex Example's profile" }).click();
  await expect(page.locator("main h1:visible")).toContainText("Alex Example");
  await page.locator('main a[href="/student/people"]:visible').click();
  await expect(page.getByLabel("Search students by name")).toBeVisible();
  for (const route of ["events", "planner", "practice", "interviews", "quizzes", "my-learning", "roadmap", "applications", "jobs", "badges", "profile", "", "leaderboard"]) {
    const path = route ? "/student/" + route : "/student";
    await test.step(path, async () => {
      await page.locator(`a[data-slot="sidebar-menu-button"][href="${path}"]:visible`).click();
      await expect(page).toHaveURL(path);
      await expect(page.locator("main h1:visible").first()).toBeVisible();
      await expect(page.locator("main [aria-busy=true]:visible")).toHaveCount(0);
    });
  }
  await expect(page.getByRole("list", { name: "Leaderboard" })).toContainText("overall xp");
  expect(errors).toEqual([]);
});
