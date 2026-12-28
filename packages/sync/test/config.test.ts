// Company repository layout (M6): the configuration and the paths Studio may write.

import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { CONFIG_FILE, DEFAULT_CONFIG, isGovernedPath, layoutOf, REFERENCE_LAYOUT } from "../src/index.ts"

describe("layout", () => {
  it("reads a company's configuration, falls back to the reference layout, and refuses an invalid one", () => {
    const root = mkdtempSync(join(tmpdir(), "sg-layout-"))
    expect(layoutOf(root)).toEqual(REFERENCE_LAYOUT)
    writeFileSync(join(root, CONFIG_FILE), JSON.stringify(DEFAULT_CONFIG))
    expect(layoutOf(root)).toEqual({ specification: "design-system", stylesheet: "styles/shadgentic.css" })
    writeFileSync(join(root, CONFIG_FILE), JSON.stringify({ ...DEFAULT_CONFIG, stylesheet: "../outside.css" }))
    expect(() => layoutOf(root)).toThrow(/inside the repository/)
  })

  it("lets Studio write only governed output, and the binding and capture only for a registration", () => {
    const company = { specification: "design-system", stylesheet: "styles/shadgentic.css" }
    const cases: [typeof company, string, { registration?: boolean }, boolean][] = [
      [REFERENCE_LAYOUT, "packages/specification/contracts/tokens/primitives.json", {}, true],
      [REFERENCE_LAYOUT, "apps/website/src/app/globals.css", {}, true],
      [REFERENCE_LAYOUT, "packages/specification/bindings/figma/shadgentic-library.json", {}, false],
      [company, "design-system/evidence/figma/agreed-values.json", {}, true],
      [company, "styles/shadgentic.css", {}, true],
      [company, "design-system/evidence/figma/variables.snapshot.json", {}, false],
      [company, "design-system/bindings/figma/shadgentic-library.json", { registration: true }, true],
      [company, "design-system/contracts/components/button.json", { registration: true }, false],
      [company, "design-system/../package.json", { registration: true }, false],
      [company, "design-system/contracts/tokens/../../x.json", {}, false],
    ]
    for (const [layout, path, options, want] of cases) expect([path, isGovernedPath(layout, path, options)]).toEqual([path, want])
  })
})
