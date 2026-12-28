import { spawnSync } from "node:child_process"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { FIXTURES, materializeCase } from "./helpers.ts"

const CLI = fileURLToPath(new URL("../src/cli/validate.ts", import.meta.url))
const run = (...args: string[]) => spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", cwd: FIXTURES })

describe("cli", () => {
  it("exits 0 for valid input", () => expect(run(materializeCase(`${FIXTURES}valid/complete`)).status).toBe(0))
  it("exits 1 for invalid input", () => expect(run(materializeCase(`${FIXTURES}invalid/tokens/alias-cycle`)).status).toBe(1))
  it("exits 2 without arguments", () => expect(run().status).toBe(2))
  it("prints a JSON report with --json", () => {
    const out = run(materializeCase(`${FIXTURES}valid/complete`), "--json")
    expect(JSON.parse(out.stdout).summary).toEqual({ documents: 2, errors: 0, warnings: 0 })
  })
  it("says explicitly when no documents were validated, and fails with --require-documents", () => {
    const empty = mkdtempSync(join(tmpdir(), "sg-empty-"))
    const plain = run(empty)
    expect(plain.status).toBe(0)
    expect(plain.stdout).toContain("No contract documents were validated.")
    expect(run(empty, "--require-documents").status).toBe(1)
  })
})
