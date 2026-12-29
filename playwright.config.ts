import { defineConfig, devices } from "@playwright/test";
import { baseURL, testEnv } from "./e2e/env";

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
  webServer: {
    command: "npx next start -p 3100",
    url: `${baseURL}/sign-in`,
    env: testEnv,
    reuseExistingServer: false,
  },
});
