import { defineConfig, devices } from "@playwright/test"

// Browser checks (e2e/): the website in Chromium. On CI against a production build (every page
// prebuilt, as users get it; React's development Strict Mode double calls are not part of what ships,
// see OI-061); locally against `next dev`, reused when one already runs here.
const PORT = 3000

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.mts",
  fullyParallel: true,
  globalSetup: "./e2e/global-setup.mts",
  timeout: 10 * 60_000,
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, ...devices["Desktop Chrome"] },
  webServer: process.env.CI
    ? { command: `pnpm build && pnpm exec next start -p ${PORT} -H 127.0.0.1`, url: `http://127.0.0.1:${PORT}`, reuseExistingServer: false, timeout: 900_000 }
    : { command: `pnpm exec next dev -p ${PORT} -H 127.0.0.1`, url: `http://127.0.0.1:${PORT}`, reuseExistingServer: true, timeout: 180_000 },
})
