import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
    // Process-spawning and full-specification tests share CPU with other packages in CI.
    testTimeout: 30_000,
  },
})
