import type { JsonValue } from "@shadgentic/contracts"
import { findLeaks } from "@shadgentic/validation"
import { describe, expect, it } from "vitest"
import { findLeaksOracle } from "../../validation/test/leak-oracle.ts"
import { generateDocs, scanOutput } from "../src/index.ts"
import { fixture, publishAll } from "./support.ts"

const ok = (r: ReturnType<typeof generateDocs>) => {
  if (!r.ok) throw new Error(r.errors.join("\n"))
  return r
}

describe("leak scan over generated outputs (synthetic authorized fixtures)", () => {
  for (const audience of ["public", "internal"] as const) {
    it(`finds exactly the oracle's findings in every ${audience} file, clean and seeded`, () => {
      const r = ok(generateDocs(fixture(publishAll()), { audience }))
      const sensitive = [...r.sensitive]
      expect(sensitive.length).toBeGreaterThan(10)
      for (const [name, text] of Object.entries(r.files)) {
        const parsed = JSON.parse(text) as JsonValue
        expect(findLeaks(parsed, r.sensitive), name).toEqual(findLeaksOracle(parsed, r.sensitive))
        // Seed every private string into the file as a value, inside a longer value and as a key.
        const seeded = { file: parsed, values: sensitive, embedded: sensitive.map((s) => `[${s}]`), keys: Object.fromEntries(sensitive.map((s, i) => [s, i])) }
        const found = findLeaks(seeded, r.sensitive)
        expect(found).toEqual(findLeaksOracle(seeded, r.sensitive))
        expect(found.filter((l) => l.pointer.startsWith("/values/")).length).toBe(sensitive.length)
        expect(scanOutput(name, JSON.stringify(seeded), r.sensitive).length).toBeGreaterThanOrEqual(found.length)
      }
    })
  }
})
