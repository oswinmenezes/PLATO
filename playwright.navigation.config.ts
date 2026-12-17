import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4317";
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL, headless: true },
  timeout: 120_000,
  expect: { timeout: 20_000 },
  workers: 1,
  webServer: [
    { command: "node e2e/student-api.mjs", url: "http://127.0.0.1:4318" },
    {
      command: "node_modules/.bin/next dev --hostname 127.0.0.1 --port 4317",
      url: baseURL + "/login",
      timeout: 120_000,
      env: {
        NEXT_PUBLIC_SITE_URL: baseURL,
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:4318",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
        SUPABASE_SECRET_KEY: "fixture",
        GEMINI_API_KEY: "",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
