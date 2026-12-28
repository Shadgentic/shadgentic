// Data Table (Step 6h-2): a composition of Table with Button, Checkbox, Badge, Input, Separator, Dropdown
// Menu, Command, Popover and Select over the 6g-0 pipeline, with no component, part, token or state of its
// own (decision P). The page's seven sets are looked into (ADR S6-98); its hand-drawn Button and table
// border are identified by their tokens (S6-100 D1, read from collection-prefixed paints: decision E1);
// its Lucide icons are icon infrastructure, not placed components (decision E2). The evidence checks every
// variant against the contract and the region mapping, and the consumer state each set depicts.

import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { compositionIdentities, compositionProblems, drawnIdentity, libraryVariables, placedInstances, tokenOwners } from "../src/pattern-composition.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const C = (n: string) => `sg.component.${n}`
const library = () => json("bindings/figma/shadgentic-library.json") as Obj
const inventory = () => json("inventory/inventory.json").entries as Obj[]
const identities = () => compositionIdentities(new Map((library().components as Obj[]).map((c) => [c.set.name as string, c.use.contract as string])), inventory())
const at = (part: string, paths: string[][], cardinality = "1") => ({ part, representations: paths.map((path) => ({ path, cardinality })) })
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const find = (nodes: Obj[], pred: (n: Obj) => boolean): Obj[] => nodes.flatMap((n) => [...(pred(n) ? [n] : []), ...find(n.children ?? [], pred)])

const ID = "sg.pattern.data-table"
const USES = ["table", "button", "checkbox", "badge", "input", "separator", "dropdown-menu", "command", "popover", "select"].map(C)
const TABLE = ["rounded-md border", "table", "Table"]
const HEAD = [...TABLE, "TableHeader", "TableRow", "children", "TableHead", "children"]
const BODY = [...TABLE, "TableBody", "TableRow", "children", "TableCell", "children"]
const TOOL = ["DataTableToolbar"]
const PAG = ["DataTablePagination", "controls"]
const SETS: Record<string, Obj[]> = {
  DataTable: [
    at("region.search", [[...TOOL, "filters", "Input"]]),
    at("region.actions", [[...TOOL, "actions", "Button"]]),
    at("region.table", [TABLE]),
    at("region.selection", [[...HEAD, "Checkbox"], [...BODY, "Checkbox"]]),
    at("region.page-size", [[...PAG, "rows-per-page", "SelectTrigger"]]),
    at("region.page-navigation", [[...PAG, "nav", "Button"]]),
  ],
  DataTableToolbar: [
    at("region.search", [["filters", "Input"]]),
    at("region.filters", [["filters", "DataTableFacetedFilter", "PopoverTrigger", "Button"]]),
    at("region.filter-values", [["filters", "DataTableFacetedFilter", "PopoverTrigger", "Button", "Separator"], ["filters", "DataTableFacetedFilter", "PopoverTrigger", "Button", "badges", "Badge"]], "0..1"),
    at("region.reset", [["filters", "Button"]], "0..1"),
    at("region.actions", [["actions", "Button"]]),
  ],
  DataTableColumnHeader: [at("region.column-header", [["DropdownMenuTrigger", "Button"]], "0..1"), at("region.menu", [["DropdownMenuContent"]], "0..1")],
  DataTableFacetedFilter: [
    at("region.filters", [["PopoverTrigger", "Button"]]),
    at("region.filter-values", [["PopoverTrigger", "Button", "Separator"], ["PopoverTrigger", "Button", "badges", "Badge"]], "0..1"),
    at("region.filter-options", [["PopoverContent"]], "0..1"),
  ],
  DataTableViewOptions: [at("region.actions", [["DropdownMenuTrigger", "Button"]]), at("region.menu", [["DropdownMenuContent"]], "0..1")],
  DataTableRowActions: [at("region.row-actions", [["DropdownMenuTrigger", "Button"]]), at("region.menu", [["DropdownMenuContent"]], "0..1")],
  DataTablePagination: [at("region.page-size", [["controls", "rows-per-page", "SelectTrigger"]]), at("region.page-navigation", [["controls", "nav", "Button"]])],
}
const OWN = new Set(Object.keys(SETS))
const contract = () => json("contracts/patterns/data-table.json") as Obj
const snapshot = (set: string) => json(`evidence/figma/patterns/${set.toLowerCase()}.snapshot.json`) as Obj
const problems = (set: string, s = snapshot(set), c = contract()) => compositionProblems(c, s, identities(), SETS[set], OWN, tokenOwners(inventory()), libraryVariables(library()))

describe("Data Table contract and inventory", () => {
  it("is the 6h pattern with its page, no upstream UI file (DSC-002), and a contract composing ten onboarded components", () => {
    const e = (json("inventory/classification.json").entries as Obj[]).find((x) => x.id === ID)!
    expect([e.kind, e.batch, e.figma, e.upstream]).toEqual(["pattern", "6h", { page: "Data Table" }, null])
    const c = contract()
    expect([c.kind, c.schemaVersion, c.status, c.uses.map((u: Obj) => u.contract), c.contexts, c.tokenBindings, c.required]).toEqual(["pattern", "0.1.0", "published", USES, ["sg.config.axis.direction"], [], []])
    for (const k of ["states", "parts", "props"]) expect(Object.keys(c)).not.toContain(k)
    for (const u of USES) expect(json(`contracts/components/${u.slice("sg.component.".length)}.json`).version).toMatch(/^0\.1\.\d+$/)
    expect(new Set(Object.values(SETS).flatMap((a) => a.map((x) => x.part)))).toEqual(new Set((c.regions as Obj[]).map((r) => r.id)))
  })

  it("cites shadcn/ui's data table and tasks examples at the locked commit as references, not locked files", () => {
    const commit = (json("upstream.lock.json").upstreams as Obj[]).find((u) => u.id === "shadcn-ui")!.commit
    expect((contract().provenance.sources as Obj[]).map((s) => [s.revision, s.path, s.license])).toEqual([
      [commit, "apps/v4/examples/base/data-table-demo.tsx", "MIT"],
      [commit, "apps/v4/app/(app)/examples/tasks/components/data-table.tsx", "MIT"],
    ])
    expect(JSON.stringify(json("upstream.lock.json"))).not.toContain("data-table")
  })

  it("leaves the Table contract's ownership of table markup unchanged, and keeps data and table state the consumer's", () => {
    const c = contract()
    expect((c.regions as Obj[]).find((r) => r.id === "region.table")).toEqual({ id: "region.table", title: "Table", cardinality: "1", accepts: [C("table")] })
    expect(c.description).toContain("are the consumer's, computed by TanStack Table")
    expect(c.description).toContain("neither stores nor fetches data")
  })
})

describe("Data Table composition evidence", () => {
  it("captures the page's seven sets, cartesian except the column header, whose excluded combinations follow the canSort rule (decision N)", () => {
    const pages = (json("evidence/figma/inventory.pages.json") as Obj)["Data Table"].sets as unknown[][]
    expect(pages.map((x) => [x[0], x[1]])).toEqual(Object.keys(SETS).map((set) => [set, snapshot(set).variants.length]))
    for (const set of Object.keys(SETS)) {
      const c = snapshot(set).completeness
      expect([set, c.cartesian]).toEqual([set, set !== "DataTableColumnHeader"])
    }
    const header = snapshot("DataTableColumnHeader").completeness
    expect([header.variants, header.expected, header.excluded.combinations.length]).toEqual([14, 24, 10])
    for (const x of header.excluded.combinations as Obj[]) expect(x.canSort === "false" && (x.sort !== "none" || x.Open !== "false")).toBe(true)
  })

  it.each(Object.keys(SETS))("%s places only sets whose identity is a contract it uses, and its region mapping holds in every variant", (set) => {
    expect(problems(set)).toEqual([])
  })

  it("places exactly these components across the sets, with every Lucide icon recorded as icon infrastructure (decision E2)", () => {
    const placed = new Set(Object.keys(SETS).flatMap((set) => (snapshot(set).variants as Obj[]).flatMap((v) => placedInstances(v.children, [], OWN).map((i) => i.set))))
    expect([...placed].sort()).toEqual(["Badge", "Button", "Checkbox", "Command", "CommandGroup", "CommandItem", "CommandSeparator", "DropdownMenuCheckboxItem", "DropdownMenuContent", "DropdownMenuItem", "DropdownMenuLabel", "DropdownMenuSeparator", "DropdownMenuSubTrigger", "Input", "SelectTrigger", "Separator", "Table", "TableCell", "TableHead", "TableRow"])
    const bound = new Set(identities().keys())
    const icons = Object.keys(SETS).flatMap((set) => (snapshot(set).variants as Obj[]).flatMap((v) => find(v.children, (n) => n.infrastructure === "icon-infrastructure")))
    expect(icons.length).toBeGreaterThan(0)
    for (const n of icons) expect([bound.has(n.set), n.children]).toEqual([false, undefined])
    for (const set of Object.keys(SETS)) for (const v of snapshot(set).variants as Obj[]) expect(find(v.children, (n) => n.set !== undefined && !n.infrastructure && n.set !== "Icon" && !OWN.has(n.set) && !bound.has(n.set))).toEqual([])
  })

  it("identifies the hand-drawn faceted-filter trigger as Button and the table border as Table by their tokens (DSC-191)", () => {
    const owners = tokenOwners(inventory())
    const trigger = find(snapshot("DataTableFacetedFilter").variants[0].children, (n) => n.name === "Button" && !n.set)[0]!
    expect([trigger.paints.every((p: string) => p.startsWith("Style::button/")), drawnIdentity(trigger.paints, owners)]).toEqual([true, C("button")])
    const border = snapshot("DataTable").variants[0].children.find((n: Obj) => n.name === "rounded-md border")
    expect(drawnIdentity(border.paints, owners)).toBe(C("table"))
  })

  it("show exactly the open menu or filter the DataTable variant depicts", () => {
    const overlay: Record<string, string | undefined> = { none: undefined, sort: "DataTableColumnHeader (open)", filter: "DataTableFacetedFilter (open)", view: "DataTableViewOptions (open)", actions: "DataTableRowActions (open)" }
    for (const v of snapshot("DataTable").variants as Obj[]) {
      const names = (v.children as Obj[]).map((n) => n.name)
      expect(names.slice(0, 3)).toEqual(["DataTableToolbar", "rounded-md border", "DataTablePagination"])
      expect(names.slice(3)).toEqual(overlay[v.props.Open] ? [overlay[v.props.Open]] : [])
    }
  })

  it("show the sort Button only on sortable columns, its icon following sort, and the sort menu only when open", () => {
    const icon: Record<string, string> = { none: "chevrons-up-down", asc: "arrow-up", desc: "arrow-down" }
    for (const v of snapshot("DataTableColumnHeader").variants as Obj[]) {
      const buttons = find(v.children, (n) => n.set === "Button")
      expect(buttons.length, JSON.stringify(v.props)).toBe(v.props.canSort === "true" ? 1 : 0)
      if (buttons[0]) expect(find(buttons[0].children ?? [], (n) => n.set === "Icon").map((n) => n.icon)).toEqual([icon[v.props.sort]])
      expect(find(v.children, (n) => n.name === "DropdownMenuContent").length).toBe(v.props.Open === "true" ? 1 : 0)
    }
  })

  it("show the selected filter values as Badges, and the Command options with checkboxes only when open", () => {
    const badges: Record<string, number> = { none: 0, some: 2, many: 1 }
    for (const v of snapshot("DataTableFacetedFilter").variants as Obj[]) {
      expect(find(v.children, (n) => n.set === "Badge").length, JSON.stringify(v.props)).toBe(badges[v.props.selected])
      const open = v.props.Open === "true"
      expect([find(v.children, (n) => n.set === "Command").length, find(v.children, (n) => n.set === "Checkbox").length > 0]).toEqual([open ? 1 : 0, open])
    }
  })

  it("show the Reset Button exactly when filtered, and the view options and row actions menus only when open", () => {
    for (const v of snapshot("DataTableToolbar").variants as Obj[]) expect(layersAt(v, ["filters", "Button"]).length).toBe(v.props.isFiltered === "true" ? 1 : 0)
    for (const set of ["DataTableViewOptions", "DataTableRowActions"]) for (const v of snapshot(set).variants as Obj[]) expect(layersAt(v, ["DropdownMenuContent"]).length).toBe(v.props.Open === "true" ? 1 : 0)
  })

  it("fail closed: a placed set of an unused contract, an icon not marked as infrastructure, and a drawn frame with mixed tokens", () => {
    const foreign = clone(snapshot("DataTablePagination"))
    foreign.variants[0].children[1].children.push({ name: "Slider", set: "Slider", variant: "dir=ltr" })
    expect(problems("DataTablePagination", foreign).some((x) => x.includes("sg.component.slider, which the pattern does not use"))).toBe(true)
    const icon = clone(snapshot("DataTable"))
    const marked = find(icon.variants, (n) => n.infrastructure === "icon-infrastructure")
    expect(marked.length).toBeGreaterThan(0)
    for (const n of marked) delete n.infrastructure
    expect(problems("DataTable", icon).some((x) => x.includes("which no binding maps to a contract"))).toBe(true)
    const mixed = clone(snapshot("DataTableFacetedFilter"))
    const trigger = find(mixed.variants[0].children, (n) => n.name === "Button" && !n.set)[0]!
    trigger.paints = [...trigger.paints, "Style::table/border"]
    expect(problems("DataTableFacetedFilter", mixed).some((x) => x.includes("which no composed component's tokens account for"))).toBe(true)
  })
})

function layersAt(v: Obj, path: string[]): Obj[] {
  let level: Obj[] = v.children
  for (const [i, name] of path.entries()) {
    const hit = level.filter((n) => n.name === name)
    if (i === path.length - 1) return hit
    level = hit.flatMap((n) => n.children ?? [])
  }
  return []
}

describe("drawn identity and icon infrastructure (decisions E1 and E2)", () => {
  const owners = new Map([["button", C("button")], ["table", C("table")]])

  it("read a paint's namespace with or without its collection, and identify nothing from mixed or unbound paints", () => {
    expect(drawnIdentity(["button/outline/bg"], owners)).toBe(C("button"))
    expect(drawnIdentity(["Style::button/outline/bg", "Style::button/outline/border"], owners)).toBe(C("button"))
    expect(drawnIdentity(["Style::button/outline/bg", "Style::table/border"], owners)).toBeUndefined()
    expect(drawnIdentity(["Style::button/outline/bg", "unbound:SOLID"], owners)).toBeUndefined()
    expect(drawnIdentity(["Mode::muted"], owners)).toBeUndefined()
  })

  it("treat an icon-infrastructure instance as content, and keep an unmarked unknown instance a placed one", () => {
    const nodes = [{ name: "timer", set: "timer", infrastructure: "icon-infrastructure" }, { name: "x", set: "x" }]
    expect(placedInstances(nodes).map((n) => n.set)).toEqual(["x"])
  })
})

const BINDING = "bindings/figma/shadgentic-library-patterns.json"
const REVIEW = "https://github.com/matmac/shadgentic/pull/108#pullrequestreview-6269092761"
const FIGMA_ONLY: Record<string, string[]> = {
  DataTable: ["Open"],
  DataTableToolbar: ["isFiltered"],
  DataTableColumnHeader: ["canSort", "sort", "Open"],
  DataTableFacetedFilter: ["selected", "Open"],
  DataTableViewOptions: ["Open"],
  DataTableRowActions: ["Open"],
  DataTablePagination: [],
}

describe("Data Table Figma binding (approved in the #108 review)", () => {
  const entries = () => (json(BINDING).components as Obj[]).filter((c) => c.use.contract === ID)

  it("bind the seven sets, with the region mapping the evidence checks and each snapshot's identifiers and digest", () => {
    expect(entries().map((e) => e.set.name)).toEqual(Object.keys(SETS))
    for (const e of entries()) {
      const s = snapshot(e.set.name)
      expect([e.private.nodeId, e.private.setKey]).toEqual([s.componentSet.private.nodeId, s.componentSet.private.key])
      expect((e.anatomy as Obj[]).map((a) => ({ part: a.part, representations: a.representations.map((r: Obj) => ({ path: r.path, cardinality: r.cardinality })) }))).toEqual(SETS[e.set.name])
      const digest = `sha256:${createHash("sha256").update(readFileSync(join(root, `evidence/figma/patterns/${e.set.name.toLowerCase()}.snapshot.json`))).digest("hex")}`
      for (const a of e.anatomy as Obj[]) expect([a.verification.status, a.verification.evidence.digest]).toEqual(["verified", digest])
    }
  })

  it("map dir to the direction context where a set has it, and every other variant property Figma-only under an approved extension deviation", () => {
    for (const e of entries()) {
      const props = snapshot(e.set.name).componentSet.properties as Obj
      expect((e.properties as Obj[]).map((p) => [p.figma.name, p.target])).toEqual("dir" in props ? [["dir", { context: "sg.config.axis.direction" }]] : [])
      expect((e.platformOnly as Obj[]).map((p) => p.property)).toEqual(FIGMA_ONLY[e.set.name])
      for (const d of e.deviations as Obj[]) expect([d.kind, d.status, d.approval]).toEqual(["extension", "approved", { by: "github:matmac", at: "2026-12-09", evidence: { kind: "pull-request-review", url: REVIEW } }])
    }
  })

  it("bring the pattern binding to 38 sets and 45 deviations, every deviation approved by a maintainer review", () => {
    const all = json(BINDING).components as Obj[]
    const devs = all.flatMap((c) => c.deviations as Obj[])
    expect([all.length, devs.length, entries().flatMap((e) => e.deviations as Obj[]).length]).toEqual([38, 45, 9])
    for (const d of devs) expect([d.status, d.approval.by, d.approval.evidence.kind]).toEqual(["approved", "github:matmac", "pull-request-review"])
  })
})

describe("Data Table records", () => {
  it("record DSC-190 to DSC-192 as open, and name Data Table in DSC-002's decision", () => {
    const d = json("inventory/classification.json").discrepancies as Obj[]
    for (const id of ["DSC-190", "DSC-191", "DSC-192"]) expect([d.find((x) => x.id === id)!.entities, d.find((x) => x.id === id)!.status]).toEqual([[ID], "open"])
    expect(d.find((x) => x.id === "DSC-002")!.decision).toContain("Step 6h-2: Data Table has a contract")
  })

  it("record @tanstack/react-table as the Data Table's only new dependency, pinned exactly at 9.0.0 with no override", () => {
    const deps = json("inventory/classification.json").dependencies as Obj[]
    expect(deps.filter((x) => /tanstack/.test(x.package))).toEqual([{ package: "@tanstack/react-table", components: [ID], decision: "installed" }])
    const website = JSON.parse(readFileSync(join(root, "../../apps/website/package.json"), "utf8")) as Obj
    expect(website.dependencies["@tanstack/react-table"]).toBe("9.0.0")
    expect(Object.keys({ ...website.dependencies, ...website.devDependencies }).filter((k) => k.startsWith("@tanstack/"))).toEqual(["@tanstack/react-table"])
    const workspace = JSON.parse(readFileSync(join(root, "../../package.json"), "utf8")) as Obj
    expect(workspace.pnpm?.overrides).toBeUndefined()
    const lock = readFileSync(join(root, "../../pnpm-lock.yaml"), "utf8")
    for (const v of ["@tanstack/react-table@9.0.0", "@tanstack/table-core@9.0.0", "@tanstack/react-store@0.11.4", "@tanstack/store@0.11.3"]) expect(lock).toContain(`'${v}'`)
    expect(lock).not.toMatch(/^overrides:/m)
  })
})
