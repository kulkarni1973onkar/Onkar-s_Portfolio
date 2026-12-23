import { defineConfig } from "@playwright/test";

// Set E2E_BASE_URL to run against a deployed site instead of the local stack.
const remote = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 1, // chat and contact share per-visitor rate limits
  // The github reporter shows failing assertions on the CI run page.
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  use: { baseURL: remote || "http://127.0.0.1:3100", trace: "retain-on-failure" },
  webServer: remote
    ? undefined
    : {
        command: "node tests/e2e/stack.mjs",
        url: "http://127.0.0.1:3100",
        reuseExistingServer: true,
        timeout: 240_000,
      },
});
