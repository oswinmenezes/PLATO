import path from "node:path";
import { expect, test } from "@playwright/test";
import { build } from "vite";

test("retrying Publish keeps the assessment, questions, and timing after a validation error", async ({ page }) => {
  // Mount the real action form in isolation so retries never publish to a live company.
  const result = await build({
    configFile: false,
    logLevel: "error",
    resolve: { alias: { "@": path.resolve("src") } },
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      write: false,
      lib: { entry: path.resolve("e2e/event-form.fixture.tsx"), formats: ["iife"], name: "EventForm" },
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  if (!("output" in bundle)) throw new Error("Expected a browser bundle");
  await page.addScriptTag({ content: bundle.output[0].code });
  await page.locator("#kind-mcq_contest").click();
  await page.locator("#mode-offline").click();
  await page.getByLabel("Venue").fill("Campus");
  await page.getByLabel("Starts").fill("2030-04-15T10:00");
  await page.getByLabel("Ends").fill("2030-04-15T11:00");
  await page.getByLabel("Registration closes").fill("2030-04-15T09:00");
  await page.locator("#submission").selectOption("minimum");
  await page.getByLabel("Minimum minutes after starting").fill("15");
  await page.locator("#questionsPdf").setInputFiles({
    name: "quiz.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF"),
  });
  await page.locator("#q-0-prompt").fill("Choose B");
  await page.getByPlaceholder("Option A").fill("A");
  await page.getByPlaceholder("Option B").fill("B");
  await page.getByText("Option B", { exact: true }).click();
  const publish = page.getByRole("button", { name: "Publish" });
  await publish.click();
  await expect(page.getByText("Give the event a title.").first()).toBeVisible();
  await expect(page.locator("#kind-mcq_contest")).toBeChecked();
  await expect(page.locator("#mode-offline")).toBeChecked();
  await expect(page.locator("#questionsPdf")).toHaveValue(/quiz.pdf$/);
  await expect(page.locator("#q-0-prompt")).toHaveValue("Choose B");
  await page.getByLabel("Title").fill("Hiring assessment");
  await publish.click();
  const response = page.locator('[data-slot="alert-description"]');
  await expect(response).toContainText('"intent":"publish"');
  const data = JSON.parse(await response.innerText());
  expect(data).toMatchObject({
    kind: "mcq_contest",
    mode: "offline",
    location: "Campus",
    submission: "minimum",
    minutes: "15",
  });
  expect(JSON.parse(data.questionsJson)).toEqual([{ prompt: "Choose B", options: ["A", "B"], correctIndex: 1 }]);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(response).toContainText('"intent":"draft"');
});
