import { defineConfig, devices } from "@playwright/test";
import { baseURL, openRouterPort, testEnv } from "./e2e/env";

// Runs on the production build: run "npm run build" first.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL, locale: "en-US" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      // A database in memory and a fake OpenRouter.
      command: "npx tsx e2e/services.ts",
      url: `http://127.0.0.1:${openRouterPort}/health`,
      reuseExistingServer: false,
    },
    {
      command: "npx next start -p 3100",
      url: `${baseURL}/sign-in`,
      env: testEnv,
      reuseExistingServer: false,
    },
  ],
});
