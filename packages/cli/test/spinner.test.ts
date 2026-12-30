// The spinner turns only in a terminal: piped output, scripts and CI get no frames at all.

import { afterEach, describe, expect, it, vi } from "vitest"

const started = vi.hoisted(() => ({ n: 0 }))
vi.mock("node:worker_threads", () => ({
  Worker: class {
    constructor() {
      started.n++
    }
    unref() {}
  },
}))
const { spin } = await import("../src/spinner.ts")

describe("spin", () => {
  const tty = process.stderr.isTTY
  afterEach(() => {
    process.stderr.isTTY = tty
    vi.restoreAllMocks()
  })

  it("draws nothing without a terminal, and its stop does nothing", () => {
    process.stderr.isTTY = false
    const write = vi.spyOn(process.stderr, "write")
    const s = spin("Comparing…")
    s.stop()
    s.stop()
    expect(started.n).toBe(0)
    expect(write).not.toHaveBeenCalled()
  })
})
