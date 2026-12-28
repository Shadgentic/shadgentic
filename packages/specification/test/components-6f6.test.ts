// Direction (Step 6f-6): a context provider with no visual properties. Its records are checked here;
// its context propagation is checked in the website's server-rendered markup (apps/website/test/
// direction.test.tsx). No visual parity is computed: there is nothing visual to compare.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { EVIDENCE_REGISTRY } from "../src/parity-evidence.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const ID = "sg.component.direction"
const contract = () => json("contracts/components/direction.json") as Obj
const binding = () => (json("bindings/code/website.json").components as Obj[]).find((c) => c.use.contract === ID)!

describe("upstream", () => {
  it("locks direction.tsx as reproduced, served and installed identically, untouched, with both exports and no unresolved API", () => {
    const f = (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === "apps/website/src/components/ui/direction.tsx")!
    expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    expect(new Set([installedSha(f), f.source.sha256, f.registry.contentSha256]).size).toBe(1)
    const text = readFileSync(join(root, "../../apps/website/src/components/ui/direction.tsx"), "utf8")
    expect(text).toContain('export {\n  DirectionProvider,\n  useDirection,\n} from "@base-ui/react/direction-provider"')
  })
})

describe("identity and contract", () => {
  it("is a provider in the inventory with the existing component contract kind: one content part, no tokens, states or visual properties", () => {
    const entry = (json("inventory/classification.json").entries as Obj[]).find((e) => e.id === ID)!
    expect([entry.kind, entry.figma, entry.batch]).toEqual(["provider", null, "6f-6"])
    const c = contract()
    expect([c.kind, c.apiPolicy, c.parts.map((p: Obj) => `${p.id}:${p.role}:${p.cardinality}`), c.props.map((p: Obj) => p.id), c.tokenBindings, c.states ?? [], c.contexts]).toEqual([
      "component", "preserve-upstream", ["part.content:content:0..1"], ["prop.children"], [], [], ["sg.config.axis.direction"],
    ])
  })

  it("realizes the existing direction context through the provider's direction prop: no second direction axis", () => {
    const b = binding()
    const axis = (json("contracts/configurations/shadgentic.json").axes as Obj[]).find((a) => a.id === "sg.config.axis.direction")!
    const direction = (b.props as Obj[]).find((p) => p.name === "direction")!
    expect(direction.target).toEqual({ context: "sg.config.axis.direction" })
    expect(direction.values.map((v: Obj) => v.canonical[0])).toEqual(axis.values.map((v: Obj) => v.id))
    expect(direction.values.map((v: Obj) => v.platform[0])).toEqual(["ltr", "rtl"])
    expect(contract().props.some((p: Obj) => /direction/.test(p.id))).toBe(false)
    expect(b.exports).toEqual([{ name: "DirectionProvider", role: "component" }])
    expect(b.notRepresented).toEqual([expect.objectContaining({ ref: "part.content", reason: "not-applicable" })])
  })
})

describe("platforms", () => {
  it("has no Figma binding and no evidence adapter: no visual comparison exists for it (DSC-180, DSC-181)", () => {
    expect((json("bindings/figma/shadgentic-library.json").components as Obj[]).some((c) => c.use.contract === ID)).toBe(false)
    expect(EVIDENCE_REGISTRY.adapters.some((a) => a.component === ID)).toBe(false)
    const dsc = (json("inventory/classification.json").discrepancies as Obj[]).filter((d) => d.entities.includes(ID)).map((d) => d.id)
    expect(dsc).toEqual(["DSC-180", "DSC-181"])
  })
})
