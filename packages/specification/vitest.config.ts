import { defineConfig } from "vitest/config"
import WeightedSequencer from "./test/support/shard-sequencer.ts"

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
    // Process-spawning and full-specification tests share CPU with other packages in CI.
    testTimeout: 30_000,
    // CI shards by recorded duration instead of path hash (docs/benchmarks/ci-remediation-6f5b.md).
    sequence: { sequencer: WeightedSequencer },
  },
})
