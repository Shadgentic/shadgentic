// A line that turns while the CLI works, so a long step doesn't look stuck. A worker thread draws it,
// straight to stderr: most of the work is synchronous and would block a timer on the main thread.
// Only in a terminal, never in CI or when the output is piped.

import { Worker } from "node:worker_threads"

const FRAMES = [..."⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"]
// flags[0]: 1 to stop; flags[1]: 1 once the line is cleared.
const DRAW = `
const { workerData } = require("node:worker_threads")
const { writeSync } = require("node:fs")
const { flags, text, frames } = workerData
for (let i = 0; Atomics.load(flags, 0) === 0; i++) {
  writeSync(2, "\\r" + frames[i % frames.length] + " " + text)
  Atomics.wait(flags, 0, 0, 80)
}
writeSync(2, "\\r\\x1b[2K")
Atomics.store(flags, 1, 1)
Atomics.notify(flags, 1)
`

let active: { stop(): void } | undefined

/** Turns with `text` until stopped; stop clears the line before anything else is written. */
export function spin(text: string): { stop(): void } {
  active?.stop()
  if (!process.stderr.isTTY || process.env.CI) return { stop() {} }
  const flags = new Int32Array(new SharedArrayBuffer(8))
  new Worker(DRAW, { eval: true, workerData: { flags, text, frames: FRAMES } }).unref()
  let stopped = false
  const handle = {
    stop() {
      if (stopped) return
      stopped = true
      Atomics.store(flags, 0, 1)
      Atomics.notify(flags, 0)
      Atomics.wait(flags, 1, 0, 500)
      if (active === handle) active = undefined
    },
  }
  return (active = handle)
}

/** Stops whatever is turning: before an error is written, and when the process exits. */
export const stopSpinning = () => active?.stop()
process.on("exit", stopSpinning)
