// Date Picker (Step 6h-1): a composition of Popover, Button and Calendar over the 6g-0 pipeline, with no
// component, part, token or state of its own (ADR S6-95; S6-101 parts are not needed). The evidence
// checks every variant of the committed composition snapshot against the contract and its region
// mapping, and the configurations the set depicts: Popover open or closed, Calendar's months per
// selection mode, and the direction context of each composed component.

import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { compositionIdentities, compositionProblems, placedInstances } from "../src/pattern-composition.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const C = (n: string) => `sg.component.${n}`
const bound = () => new Map((json("bindings/figma/shadgentic-library.json").components as Obj[]).map((c) => [c.set.name as string, c.use.contract as string]))
const identities = () => compositionIdentities(bound(), json("inventory/inventory.json").entries)
const at = (part: string, paths: string[][], cardinality: string) => ({ part, representations: paths.map((path) => ({ path, cardinality })) })

const ID = "sg.pattern.date-picker"
const TRIG = ["Popover", "Trigger", "PopoverTrigger"]
const CONT = ["Popover", "Content", "PopoverContent"]
// The trigger's Button layer has one of two names per variant (DSC-188).
const BUTTON = [[...TRIG, "children", "Button"], [...TRIG, "children", "PopoverTrigger (Button)"]]
const ANATOMY = [
  at("region.popover", [["Popover"]], "1"),
  at("region.trigger", [TRIG], "1"),
  at("region.button", BUTTON, "0..1"),
  at("region.content", [CONT], "0..1"),
  at("region.calendar", [[...CONT, "children", "Calendar"]], "0..1"),
]
const contract = () => json("contracts/patterns/date-picker.json") as Obj
const snapshot = () => json("evidence/figma/patterns/datepicker.snapshot.json") as Obj
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const find = (nodes: Obj[], pred: (n: Obj) => boolean): Obj[] => nodes.flatMap((n) => [...(pred(n) ? [n] : []), ...find(n.children ?? [], pred)])
const layers = (v: Obj, path: string[]) => {
  let level: Obj[] = v.children
  for (const [i, name] of path.entries()) {
    const hit = level.filter((n) => n.name === name)
    if (i === path.length - 1) return hit
    level = hit.flatMap((n) => n.children ?? [])
  }
  return []
}

describe("Date Picker contract and inventory", () => {
  it("is the 6h pattern with its page, no upstream UI file (DSC-002), and a contract composing Popover, Button and Calendar only", () => {
    const e = (json("inventory/classification.json").entries as Obj[]).find((x) => x.id === ID)!
    expect([e.kind, e.batch, e.figma, e.upstream]).toEqual(["pattern", "6h", { page: "Date Picker" }, null])
    const c = contract()
    expect([c.kind, c.schemaVersion, c.status, c.uses.map((u: Obj) => u.contract), c.contexts, c.tokenBindings, c.required]).toEqual(["pattern", "0.1.0", "published", [C("popover"), C("button"), C("calendar")], ["sg.config.axis.direction"], [], []])
    expect(Object.keys(c)).not.toContain("states")
    expect(Object.keys(c)).not.toContain("parts")
    for (const u of c.uses as Obj[]) expect(json(`contracts/components/${u.contract.slice("sg.component.".length)}.json`).version).toMatch(/^0\.1\.\d+$/)
    expect((c.regions as Obj[]).map((r) => r.id)).toEqual(ANATOMY.map((a) => a.part))
  })

  it("cites shadcn/ui's date picker docs examples at the locked upstream commit as a reference, not a locked file", () => {
    const c = contract()
    const lock = json("upstream.lock.json") as Obj
    const commit = (lock.upstreams as Obj[]).find((u) => u.id === "shadcn-ui")!.commit
    expect(c.provenance.class).toBe("upstream-derived")
    expect((c.provenance.sources as Obj[]).map((s) => [s.project, s.revision, s.path, s.license])).toEqual([
      ["shadcn-ui/ui", commit, "apps/v4/examples/base/date-picker-demo.tsx", "MIT"],
      ["shadcn-ui/ui", commit, "apps/v4/examples/base/date-picker-range.tsx", "MIT"],
    ])
    expect(JSON.stringify(lock)).not.toContain("date-picker")
  })

  it("leaves selection, months, locale, time zone and disabled dates to Calendar's own props (no pattern property)", () => {
    const props = (json("contracts/components/calendar.json").props as Obj[]).map((p) => p.id)
    for (const p of ["prop.mode", "prop.selected", "prop.number-of-months", "prop.disabled", "prop.locale", "prop.time-zone", "prop.week-starts-on"]) expect(props).toContain(p)
    expect((json("contracts/components/popover.json").props as Obj[]).map((p) => p.id)).toContain("prop.open")
    expect(Object.keys(contract())).not.toContain("props")
  })
})

describe("Date Picker composition evidence", () => {
  it("captures the page's one set with every variant (the cartesian product)", () => {
    const s = snapshot()
    expect([s.snapshotKind, s.componentSet.name, s.variants.length, s.completeness.cartesian]).toEqual(["composition", "DatePicker", 16, true])
    expect(Object.keys(s.componentSet.properties)).toEqual(["mode", "value", "Open", "dir"])
    expect((json("evidence/figma/inventory.pages.json") as Obj)["Date Picker"].sets).toEqual([["DatePicker", 16, expect.any(String)]])
  })

  it("places only sets whose identity is a contract it uses, and its region mapping holds in every variant", () => {
    const s = snapshot()
    expect(compositionProblems(contract(), s, identities(), ANATOMY)).toEqual([])
    const placed = new Set((s.variants as Obj[]).flatMap((v) => placedInstances(v.children).map((i) => i.set)))
    expect([...placed].sort()).toEqual(["Button", "Calendar", "Popover", "PopoverContent", "PopoverTrigger"])
  })

  it("draw exactly one trigger Button, an outline Button, in every variant", () => {
    for (const v of snapshot().variants as Obj[]) {
      const buttons = BUTTON.flatMap((p) => layers(v, p))
      expect(buttons.length, JSON.stringify(v.props)).toBe(1)
      expect([buttons[0]!.set, buttons[0]!.variant]).toEqual(["Button", "variant=outline, size=default, state=enabled, dir=ltr"])
    }
  })

  it("show the Popover's content with a Calendar exactly when open, one month for a single date and two for a range", () => {
    for (const v of snapshot().variants as Obj[]) {
      const content = layers(v, CONT)
      const calendar = layers(v, [...CONT, "children", "Calendar"])
      expect([content.length, calendar.length], JSON.stringify(v.props)).toEqual(v.props.Open === "true" ? [1, 1] : [0, 0])
      if (calendar[0]) expect(calendar[0].variant).toContain(`numberOfMonths=${v.props.mode === "range" ? 2 : 1}`)
    }
  })

  it("show a chevron for a single date and a calendar icon for a range in the trigger", () => {
    for (const v of snapshot().variants as Obj[]) {
      const icons = find(BUTTON.flatMap((p) => layers(v, p)), (n) => n.set === "Icon").map((n) => n.icon)
      expect(icons, JSON.stringify(v.props)).toEqual([v.props.mode === "range" ? "calendar" : "chevron-down"])
    }
  })

  it("follow the direction context in Popover, its trigger and content, and Calendar (the Button stays ltr: DSC-188)", () => {
    for (const v of snapshot().variants as Obj[]) {
      const sets = find(v.children, (n) => ["Popover", "PopoverTrigger", "PopoverContent", "Calendar"].includes(n.set))
      expect(sets.length).toBeGreaterThanOrEqual(2)
      for (const n of sets) expect(n.variant, `${JSON.stringify(v.props)} ${n.set}`).toContain(`dir=${v.props.dir}`)
    }
  })

  it("show the value in Calendar's own day modifiers: one selected day, or a range start, middle and end; today when empty", () => {
    const days = (v: Obj) => find(layers(v, [...CONT, "children", "Calendar"]), (n) => n.set === "CalendarDayButton").map((n) => n.variant.split(",")[0])
    const count = (v: Obj, m: string) => days(v).filter((d: string) => d === `modifier=${m}`).length
    for (const v of (snapshot().variants as Obj[]).filter((x) => x.props.Open === "true")) {
      const sel = [count(v, "selected"), count(v, "range-start"), count(v, "range-middle"), count(v, "range-end"), count(v, "today")]
      const expected = v.props.value === "empty" ? [0, 0, 0, 0, 1] : v.props.mode === "range" ? [0, 1, 6, 1, 0] : [1, 0, 0, 0, 0]
      expect(sel, JSON.stringify(v.props)).toEqual(expected)
    }
  })

  it("draw nothing of its own: no painted node outside the composed instances", () => {
    const own = (nodes: Obj[]): Obj[] => nodes.flatMap((n) => (n.set ? [] : [n, ...own(n.children ?? [])]))
    for (const v of snapshot().variants as Obj[]) {
      expect(v.root.paints ?? []).toEqual([])
      expect(own(v.children).filter((n) => (n.paints ?? []).length > 0)).toEqual([])
    }
  })

  it("fail closed: a placed set of an unused contract, a missing trigger Button, or a trigger Button under both names", () => {
    const s = snapshot()
    const foreign = clone(s)
    foreign.variants[0].children[0].children[0].children[0].children[0].children.push({ name: "Select", set: "Select", variant: "dir=ltr" })
    expect(compositionProblems(contract(), foreign, identities(), ANATOMY).length).toBeGreaterThan(0)
    const missing = clone(s)
    const slot = missing.variants[0].children[0].children[0].children[0].children[0]
    slot.children = []
    expect(compositionProblems(contract(), missing, identities(), [...ANATOMY.slice(0, 2), at("region.button", [BUTTON[0]!], "1"), ...ANATOMY.slice(3)]).length).toBeGreaterThan(0)
    const twice = clone(s)
    const t = twice.variants[0].children[0].children[0].children[0].children[0]
    t.children.push({ ...clone(t.children[0]), name: "PopoverTrigger (Button)" })
    const v = twice.variants[0]
    expect(BUTTON.flatMap((p) => layers(v, p)).length).toBe(2)
  })
})

describe("Date Picker records", () => {
  it("record DSC-188 and DSC-189 as open, and keep DSC-002 open for Data Table and Typography", () => {
    const d = json("inventory/classification.json").discrepancies as Obj[]
    for (const id of ["DSC-188", "DSC-189"]) expect([d.find((x) => x.id === id)!.entities, d.find((x) => x.id === id)!.status]).toEqual([[ID], "open"])
    const dsc2 = d.find((x) => x.id === "DSC-002")!
    // Resolved at Step 6h-3: Data Table has a contract and Typography is foundation infrastructure.
    expect([dsc2.status, dsc2.entities]).toEqual(["resolved", ["sg.pattern.data-table", "sg.pattern.date-picker"]])
  })

  it("add no dependency: Calendar's react-day-picker stays its only date dependency, and no dependency is recorded for Date Picker", () => {
    const deps = json("inventory/classification.json").dependencies as Obj[]
    expect(deps.find((x) => x.package === "react-day-picker")).toEqual({ package: "react-day-picker", components: [C("calendar")], decision: "installed" })
    expect(deps.filter((x) => (x.components as string[]).includes(ID))).toEqual([])
    const website = JSON.parse(readFileSync(join(root, "../../apps/website/package.json"), "utf8")) as Obj
    expect(Object.keys({ ...website.dependencies, ...website.devDependencies }).filter((k) => /date-picker|datepicker/.test(k))).toEqual([])
  })

  it("leave Data Table and Typography to their own steps: Data Table a 6h pattern, Typography no canonical identity (Step 6h-3)", () => {
    const entries = json("inventory/classification.json").entries as Obj[]
    expect(entries.find((e) => e.id === "sg.pattern.data-table")!.batch).toBe("6h")
    expect(entries.some((e) => e.id === "sg.pattern.typography")).toBe(false)
  })

})

const BINDING = "bindings/figma/shadgentic-library-patterns.json"
const REVIEW = "https://github.com/matmac/shadgentic/pull/107#pullrequestreview-6268186833"

describe("Date Picker Figma binding (approved in the #107 review)", () => {
  const entries = () => (json(BINDING).components as Obj[]).filter((c) => c.use.contract === ID)

  it("bind the DatePicker set, with the region mapping the evidence checks and the snapshot's identifiers and digest", () => {
    const [e, ...rest] = entries()
    expect(rest).toEqual([])
    expect(e!.set.name).toBe("DatePicker")
    const s = snapshot()
    expect([e!.private.nodeId, e!.private.setKey]).toEqual([s.componentSet.private.nodeId, s.componentSet.private.key])
    expect((e!.anatomy as Obj[]).map((a) => ({ part: a.part, representations: a.representations.map((r: Obj) => ({ path: r.path, cardinality: r.cardinality })) }))).toEqual(ANATOMY)
    const digest = `sha256:${createHash("sha256").update(readFileSync(join(root, "evidence/figma/patterns/datepicker.snapshot.json"))).digest("hex")}`
    for (const a of e!.anatomy as Obj[]) expect([a.verification.status, a.verification.evidence.digest]).toEqual(["verified", digest])
  })

  it("map only dir, to the direction context, and declare mode, value and Open Figma-only under approved extension deviations", () => {
    const e = entries()[0]!
    expect((e.properties as Obj[]).map((p) => [p.figma.name, p.target])).toEqual([["dir", { context: "sg.config.axis.direction" }]])
    expect((e.platformOnly as Obj[]).map((p) => [p.property, p.deviation])).toEqual([
      ["mode", "dev.datepicker-mode-depiction"],
      ["value", "dev.datepicker-value-depiction"],
      ["Open", "dev.datepicker-open-depiction"],
    ])
    for (const d of e.deviations as Obj[]) expect([d.kind, d.status, d.approval]).toEqual(["extension", "approved", { by: "github:matmac", at: "2026-12-09", evidence: { kind: "pull-request-review", url: REVIEW } }])
  })

  it("leave state ownership with the composed components: the contract gains no property or state for the depicted variants", () => {
    const c = contract()
    for (const k of ["props", "states", "parts"]) expect(Object.keys(c)).not.toContain(k)
    expect((json("contracts/components/calendar.json").props as Obj[]).find((p) => p.id === "prop.mode")!.values).toEqual(["single", "multiple", "range"])
  })

  it("add one set and three deviations to the pattern binding (30 → 31 sets, 33 → 36 deviations at Step 6h-1), every deviation approved by a maintainer review", () => {
    const all = json(BINDING).components as Obj[]
    expect([entries().length, entries().flatMap((c) => c.deviations as Obj[]).length]).toEqual([1, 3])
    const devs = all.flatMap((c) => c.deviations as Obj[])
    for (const d of devs) expect([d.status, d.approval.by, d.approval.evidence.kind]).toEqual(["approved", "github:matmac", "pull-request-review"])
  })
})
