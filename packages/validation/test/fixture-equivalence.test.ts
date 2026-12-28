import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { caseName, FIXTURES, fixtureCases, loadCase } from "./helpers.ts"

// manifest.json was recorded from the literal fixtures before the shared-base migration
// (main@1c78e18). Every case must still produce byte-identical inputs and identical codes.
const manifest = JSON.parse(readFileSync(`${FIXTURES}manifest.json`, "utf8")) as {
  cases: Record<string, { files: Record<string, string>; codes: string[] }>
}
const sha256 = (s: string) => createHash("sha256").update(Buffer.from(s, "utf8")).digest("hex")

describe("fixture equivalence", () => {
  const cases = fixtureCases()

  it("covers exactly the recorded cases", () => {
    expect(cases.map(caseName).sort()).toEqual(Object.keys(manifest.cases).sort())
  })

  for (const dir of cases) {
    const name = caseName(dir)
    it(`${name} materializes byte-identical inputs and unchanged codes`, () => {
      const recorded = manifest.cases[name]!
      const { inputs, codes } = loadCase(dir)
      expect(inputs.map((i) => i.path)).toEqual(Object.keys(recorded.files).sort())
      for (const input of inputs) expect(sha256(input.content), `${name}/${input.path}`).toBe(recorded.files[input.path])
      expect(codes).toEqual(recorded.codes)
    })
  }
})
