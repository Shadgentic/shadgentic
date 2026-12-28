// Typography as foundation infrastructure (Step 6h-3, option A; ADR S6-102): not a pattern, not a contract.
// Its captured Figma page is accounted for by an infrastructure classification whose set and variant
// counts must match the capture; the canonical identities drop from 24 to 23 patterns.

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { buildInventory } from "../src/inventory.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const dirJson = (d: string): Obj[] => readdirSync(join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dirJson(`${d}/${e.name}`) : e.name.endsWith(".json") ? [json(`${d}/${e.name}`)] : []))
const inputs = (classification: Obj = json("inventory/classification.json")) => ({
  upstream: json("inventory/upstream.json"),
  figmaPages: json("evidence/figma/inventory.pages.json"),
  classification,
  contracts: [...dirJson("contracts/components"), ...dirJson("contracts/patterns")],
  bindings: dirJson("bindings"),
  lock: json("upstream.lock.json"),
  tokenSets: dirJson("contracts/tokens"),
  parity: () => false,
})
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

describe("Typography foundation classification", () => {
  it("is no canonical identity: 93 components, 1 provider and 23 patterns, every pattern with a contract", () => {
    const { inventory, errors } = buildInventory(inputs())
    expect(errors).toEqual([])
    expect(inventory.counts.canonical).toEqual({ components: 93, providers: 1, patterns: 23 })
    const ids = (inventory.entries as Obj[]).map((e) => e.id)
    expect(ids).not.toContain("sg.pattern.typography")
    const patterns = new Set(dirJson("contracts/patterns").map((c) => c.id))
    expect((inventory.entries as Obj[]).filter((e) => e.kind === "pattern").every((e) => patterns.has(e.id))).toBe(true)
  })

  it("accounts for the Typography page as typography-foundation infrastructure, keeping all 86 captured pages accounted for", () => {
    const c = json("inventory/classification.json") as Obj
    expect((c.infrastructure.figma as Obj[]).find((i) => i.page === "Typography")).toEqual({ page: "Typography", sets: 16, variants: 36, role: "typography-foundation" })
    const { inventory } = buildInventory(inputs())
    expect([inventory.counts.figma.pages, inventory.counts.figma.mappedPages, inventory.counts.figma.unresolvedPages]).toEqual([86, 86, 0])
  })

  it("fail closed: wrong set or variant counts, a page also mapped to an entity, or no classification at all", () => {
    const counts = clone(json("inventory/classification.json"))
    counts.infrastructure.figma.find((i: Obj) => i.page === "Typography").variants = 35
    expect(buildInventory(inputs(counts)).errors).toContain('infrastructure page "Typography" records 16 sets and 35 variants; the capture has 16 and 36')
    const twice = clone(json("inventory/classification.json"))
    twice.entries.push({ id: "sg.pattern.typography", kind: "pattern", title: "Typography", upstream: null, figma: { page: "Typography" }, tokens: null, batch: "6h" })
    expect(buildInventory(inputs(twice)).errors).toContain('infrastructure page "Typography" is already mapped to sg.pattern.typography')
    const none = clone(json("inventory/classification.json"))
    none.infrastructure.figma = none.infrastructure.figma.filter((i: Obj) => i.page !== "Typography")
    expect(buildInventory(inputs(none)).errors).toContain('Figma page "Typography" is neither mapped nor recorded as unresolved')
  })

  it("resolve DSC-002: Date Picker and Data Table have contracts, and Typography is foundation infrastructure", () => {
    const dsc = (json("inventory/classification.json").discrepancies as Obj[]).find((d) => d.id === "DSC-002")!
    expect([dsc.status, dsc.entities]).toEqual(["resolved", ["sg.pattern.data-table", "sg.pattern.date-picker"]])
    expect(dsc.decision).toContain("Typography is not a pattern")
  })
})
