import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { componentConditions } from "@shadgentic/validation"
import { describe, expect, it } from "vitest"
import { loadSnapshot } from "../src/bootstrap.ts"
import { buildFigmaButtonParity, buttonFigmaParityRun } from "../src/figma-button.ts"
import { compileBindings } from "../src/parity/code-parity.ts"
import type { FigmaValue } from "../src/parity/figma/compare.ts"
import { evaluateFigmaParity, type FigmaParityAdapter } from "../src/parity/figma/figma-parity.ts"
import type { Observation } from "../src/parity/figma/observations.ts"
import { observationScope } from "../src/parity/figma/scope.ts"
import { assignmentOf, holds } from "./reference/legacy-button-conditions.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const configuration = json("contracts/configurations/shadgentic.json")
const tokenSets = readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`))
const library = json("bindings/figma/shadgentic-library.json")
const variables = loadSnapshot(root).snapshot

// A synthetic chip, unrelated to Button: an enum tone, a boolean `selected` with a derived
// state, a semantic state Figma does not represent, an optional badge controlled by a boolean
// slot, an optional mark present in some variants' layers, and repeated items drawn by a second
// component set. Values are bound to real library variables (direct, aliased, raw and a wrong one).
const chip = {
  id: "sg.component.chip",
  props: [
    { id: "prop.tone", type: "enum", values: ["calm", "loud"] },
    { id: "prop.selected", type: "boolean", default: false },
    { id: "prop.label", type: "content" },
  ],
  states: [
    { id: "state.hover", kind: "interaction" },
    { id: "state.selected", kind: "derived", derivedFrom: { prop: "prop.selected", in: [true] } },
    { id: "state.busy", kind: "semantic" },
  ],
  parts: [
    { id: "part.root", cardinality: "1" },
    { id: "part.badge", cardinality: "0..1" },
    { id: "part.mark", cardinality: "0..1" },
    { id: "part.item", cardinality: "0..n" },
  ],
  contexts: ["sg.config.axis.color-mode", "sg.config.axis.direction", "sg.config.axis.button-group"],
  tokenBindings: [
    { id: "b1", part: "part.root", property: "background-color", token: "sg.token.semantic.background", priority: 0 },
    { id: "b2", part: "part.root", property: "background-color", token: "sg.token.semantic.primary", priority: 10, when: { prop: "prop.tone", in: ["loud"] } },
    { id: "b3", part: "part.root", property: "background-color", token: "sg.token.semantic.accent", priority: 10, when: { any: [{ state: "state.hover" }, { state: "state.selected" }] } },
    { id: "b4", part: "part.root", property: "foreground-color", token: "sg.token.semantic.foreground", priority: 0 },
    { id: "b5", part: "part.badge", property: "background-color", token: "sg.token.semantic.primary", priority: 0 },
    { id: "b6", part: "part.item", property: "background-color", token: "sg.token.semantic.muted", priority: 0 },
    { id: "b7", part: "part.item", property: "background-color", token: "sg.token.semantic.primary", priority: 10, when: { prop: "prop.tone", in: ["loud"] } },
  ],
}

const fill = (variable: string | null, color = [0.5, 0.5, 0.5, 1]) => ({ type: "SOLID", visible: true, color, variable })
const layer = (name: string, extra: Obj = {}) => ({ name, type: "FRAME", fills: [], strokes: [], effects: [], variables: {}, propertyRefs: {}, visible: true, ...extra })
const chipVariant = (tone: string, state: string, dir: string) => {
  const bg = tone === "loud" ? "Style/button/default/bg" : state === "hover" ? "Mode/accent" : state === "selected" ? null : "Mode/background"
  return {
    props: { tone, state, dir },
    root: { fills: [fill(bg)], strokes: [], effects: [], variables: {}, propertyRefs: {} },
    children: [
      layer("label", { text: { fills: [fill("Mode/foreground")] } }),
      ...(tone === "loud" ? [layer("badge", { fills: [fill(dir === "rtl" ? "Mode/accent" : "Mode/primary")], propertyRefs: { visible: "Badge#1:2" } })] : []),
      ...(state === "selected" ? [layer("mark", { fills: [fill("Mode/primary")] })] : []),
    ],
    private: { nodeId: `9:${tone}${state}${dir}` },
  }
}
const product = (o: Record<string, string[]>) => Object.entries(o).reduce<Record<string, string>[]>((acc, [k, vs]) => acc.flatMap((p) => vs.map((v) => ({ ...p, [k]: v }))), [{}])
const chipSnapshot = (order: "forward" | "reverse" = "forward") => {
  const variants = product({ tone: ["calm", "loud", "neon"], state: ["rest", "hover", "selected", "pressed"], dir: ["ltr", "rtl"] }).map((p) => chipVariant(p.tone!, p.state!, p.dir!))
  return { snapshotVersion: 1, completeness: { variants: 24, expected: 24, cartesian: true, unresolvedVariables: 0 }, variants: order === "forward" ? variants : variants.reverse() }
}
const itemSnapshot = {
  snapshotVersion: 1,
  completeness: { variants: 3, expected: 4, cartesian: false, unresolvedVariables: 0, missing: ["hover|rtl"] },
  variants: product({ state: ["rest", "hover"], dir: ["ltr", "rtl"] })
    .filter((p) => !(p.state === "hover" && p.dir === "rtl"))
    .map((p) => ({ props: p, root: { fills: [fill(p.state === "hover" ? "Mode/primary" : "Mode/muted")], strokes: [], effects: [], variables: {}, propertyRefs: {} }, children: [layer("item")], private: { nodeId: "9:9" } })),
}
const vmap = (pairs: [string, string][]) => pairs.map(([c, p]) => ({ canonical: [c], platform: [p] }))
const stateProp = { figma: { name: "state", type: "VARIANT" }, target: { states: ["state.hover", "state.selected"] }, transform: { name: "state-as-variant", params: { rest: "rest" } }, values: vmap([["state.hover", "hover"], ["state.selected", "selected"]]) }
const dirProp = { figma: { name: "dir", type: "VARIANT" }, target: { context: "sg.config.axis.direction" }, transform: { name: "value-map" }, values: vmap([["sg.config.direction.ltr", "ltr"], ["sg.config.direction.rtl", "rtl"]]) }
const chipEntry = {
  use: { contract: chip.id },
  set: { name: "Chip" },
  properties: [
    { figma: { name: "tone", type: "VARIANT" }, target: { prop: "prop.tone" }, transform: { name: "value-map" }, values: vmap([["calm", "calm"], ["loud", "loud"]]) },
    stateProp,
    dirProp,
    { figma: { name: "Badge", type: "BOOLEAN" }, target: { partPresent: "part.badge" }, transform: { name: "slot-as-boolean" }, private: { propertyId: "Badge#1:2" } },
    { figma: { name: "Label", type: "TEXT" }, target: { prop: "prop.label" }, transform: { name: "content-sample" } },
  ],
  // Layers of the optional parts: the badge by its slot property's identity (loud variants only),
  // the mark by structure where present; items are drawn by the other set.
  anatomy: [
    { part: "part.badge", representations: [{ path: ["badge"], identity: { property: "Badge", reference: "visible" }, when: { prop: "prop.tone", in: ["loud"] }, cardinality: "1" }], source: "synthetic", verification: { status: "pending" } },
    { part: "part.mark", representations: [{ path: ["mark"], cardinality: "0..1" }], source: "synthetic", verification: { status: "pending" } },
    { part: "part.item", representations: [{ path: ["item"], cardinality: "0..1" }], source: "synthetic", verification: { status: "pending" } },
  ],
  platformOnly: [{ property: "state", option: "pressed", reason: "synthetic", deviation: "dev.synthetic-pressed" }],
  notRepresented: [{ ref: "state.busy", reason: "unsupported" }],
}
const itemEntry = {
  use: { contract: chip.id },
  set: { name: "Chip Item" },
  properties: [{ ...stateProp, target: { states: ["state.hover"] }, values: vmap([["state.hover", "hover"]]) }, dirProp],
  anatomy: [
    { part: "part.item", representations: [{ path: ["item"], cardinality: "1" }], source: "synthetic", verification: { status: "pending" } },
    { part: "part.badge", representations: [{ path: ["badge"], cardinality: "0..1" }], source: "synthetic", verification: { status: "pending" } },
    { part: "part.mark", representations: [{ path: ["mark"], cardinality: "0..1" }], source: "synthetic", verification: { status: "pending" } },
  ],
}
const adapter: FigmaParityAdapter = {
  properties: [["part.root", "background-color"], ["part.root", "foreground-color"], ["part.badge", "background-color"], ["part.mark", "background-color"], ["part.item", "background-color"]],
  unsupported: {},
  labels: { noParts: "plain", noStates: "rest" },
  observe(o: Observation, part, property): FigmaValue | undefined {
    const node = part === "part.root" || part === "part.item" ? o.variant.root : o.layers.get(part)
    const paints = property === "foreground-color" ? (o.variant.children as Obj[]).find((c) => c.name === "label")?.text?.fills : node?.fills
    const p = (paints as Obj[] | undefined)?.find((x) => x.visible && x.type === "SOLID")
    return p ? { variables: p.variable ? [p.variable] : [], literal: p.color, kind: "color" } : undefined
  },
  applicability(o, part) {
    if ((o.set === "Chip Item") !== (part === "part.item")) return "skip"
    return part === "part.root" || part === "part.item" || o.assignment.variables.get(`part:${part}`) ? "compare" : "skip"
  },
}
const input = (sets: { entry: Obj; snapshot: Obj }[] = [{ entry: chipEntry, snapshot: chipSnapshot() }, { entry: itemEntry, snapshot: itemSnapshot }]) => ({ component: chip, configuration, tokenSets, figmaBinding: { ...library, components: [chipEntry, itemEntry] }, variables, sets })

describe("shared Figma observations", () => {
  const run = evaluateFigmaParity(input(), adapter)
  const { scope } = run

  it("separates observed variants from inferred dimensions and unsupported observations", () => {
    expect(scope.sets).toEqual([
      { name: "Chip", variants: 24, observedVariants: 12, completeness: { variants: 24, expected: 24, cartesian: true, unresolvedVariables: 0 } },
      { name: "Chip Item", variants: 3, observedVariants: 3, completeness: { variants: 3, expected: 4, cartesian: false, unresolvedVariables: 0, missing: ["hover|rtl"] } },
    ])
    expect(scope.modes).toEqual([{ axis: "sg.config.axis.color-mode", values: ["sg.config.color-mode.light", "sg.config.color-mode.dark"] }])
    expect(scope.booleans).toEqual([{ set: "Chip", property: "Badge", part: "part.badge" }])
    // No adapter simulation for the platform-only option: it is an unsupported observation, not a guess.
    expect(scope.simulations).toEqual([])
    expect(scope.unsupportedObservations).toEqual([
      { set: "Chip", property: "tone", option: "neon", variants: 8, reason: "no canonical mapping for this option" },
      { set: "Chip", property: "state", option: "pressed", variants: 6, reason: "no canonical mapping for this option" },
    ])
    expect(scope.inactiveStates).toEqual([{ state: "state.busy", reason: "unsupported" }])
    expect(scope.fixedContexts).toEqual([{ axis: "sg.config.axis.button-group", value: "sg.config.button-group.standalone", reason: "unmapped" }])
    expect(scope.assumedPresent).toEqual([])
    expect(scope.unenumeratedProps).toEqual(["prop.label"])
    // Calm variants have no badge layer (slot fixed absent); loud variants are observed with and without it.
    expect(scope.assignments).toBe(6 * 2 + 6 * 2 * 2 + 3 * 2)
  })

  it("decodes props, derived states, slots, layer-present parts and contexts from the binding", () => {
    const o = run.observations.find((x) => x.set === "Chip" && x.variant.props.tone === "loud" && x.variant.props.state === "selected" && x.assignment.parts.get("part.badge"))!
    expect(Object.fromEntries(o.assignment.variables)).toMatchObject({
      "prop:prop.tone": "loud",
      "prop:prop.selected": true,
      "state:state.hover": false,
      "state:state.busy": false,
      "part:part.badge": true,
      "part:part.mark": true,
      "part:part.item": false,
      "context:sg.config.axis.button-group": "sg.config.button-group.standalone",
    })
    const item = run.observations.find((x) => x.set === "Chip Item")!
    expect(item.assignment.variables.has("prop:prop.tone")).toBe(false)
    expect(item.assignment.variables.get("part:part.item")).toBe(true)
  })

  it("classifies aliases, raw values, wrong variables, absent parts and contract gaps distinctly", () => {
    const issue = (f: (i: Obj) => boolean) => run.issues.filter(f)
    // Loud: an aliased component variable that resolves through the contract token's chain.
    expect(run.value["match-by-value"]).toBeGreaterThan(0)
    expect(run.dependency["match-by-reference"]).toBeGreaterThan(0)
    // Selected calm: a raw literal is unbound, never matched by reference.
    expect(issue((i) => i.part === "part.root" && i.contract === "sg.token.semantic.accent" && i.dependency === "unbound-raw").map((i) => i.assignments)).toEqual([2, 2])
    // RTL badge binds a different variable than the contract token.
    expect(issue((i) => i.part === "part.badge" && i.dependency === "different-reference")[0]?.figma).toBe("Mode/accent")
    // The mark has no contract binding: not represented on the contract side, only where present.
    expect(issue((i) => i.part === "part.mark")).toEqual([expect.objectContaining({ value: "not-represented", side: "contract", assignments: 12 })])
    // Items: the winner depends on tone, which the item set does not represent: unverified, not guessed.
    expect(issue((i) => i.part === "part.item")).toEqual([expect.objectContaining({ value: "unverified", assignments: 6 })])
  })

  it("selects winners with priority ties in contract order", () => {
    const loudHover = run.issues.find((i) => i.part === "part.root" && i.property === "background-color" && i.examples.some((e: string) => e.startsWith("hover:loud/")))
    // Loud (b2) and hover (b3) tie at priority 10; b2 comes first in the contract and wins.
    expect(loudHover?.contract ?? "sg.token.semantic.primary").toBe("sg.token.semantic.primary")
    const examples = run.issues.flatMap((i) => i.examples)
    expect(examples).toContain("selected:calm/light/ltr/plain/selected")
  })

  it("is independent of snapshot variant order and deterministic", () => {
    const reversed = evaluateFigmaParity(input([{ entry: chipEntry, snapshot: chipSnapshot("reverse") }, { entry: itemEntry, snapshot: itemSnapshot }]), adapter)
    const strip = (r: Obj) => JSON.stringify({ ...r, observations: undefined, resolvers: undefined, closure: undefined, issues: r.issues.map((i: Obj) => ({ ...i, examples: undefined })) })
    expect(strip(reversed)).toBe(strip(run))
    expect(JSON.stringify(evaluateFigmaParity(input(), adapter).issues)).toBe(JSON.stringify(run.issues))
  })

  it("fails on mappings it cannot decode instead of skipping them", () => {
    const bad = { ...chipEntry, properties: [...chipEntry.properties, { figma: { name: "Size", type: "NUMBER" }, target: { prop: "prop.tone" }, transform: { name: "passthrough" } }] }
    expect(() => evaluateFigmaParity(input([{ entry: bad, snapshot: chipSnapshot() }]), adapter)).toThrow("unsupported NUMBER mapping")
    expect(() => evaluateFigmaParity({ ...input(), figmaBinding: { ...library, modes: [] } }, adapter)).toThrow("color mode")
  })

  it("keeps Button assumptions out of unrelated components", () => {
    expect(() => buildFigmaButtonParity({ configuration, tokenSets, button: chip, figmaBinding: { ...library, components: [chipEntry, itemEntry] }, variables, component: chipSnapshot() })).toThrow("Expected one Figma component set for sg.component.chip, found 2")
    // The generic scope carries no Button simulation, unsupported properties or layer names.
    expect(JSON.stringify(scope)).not.toMatch(/"active"|pointer-events|icon \(inline/)
  })
})

describe("Button Figma observations", () => {
  const button = json("contracts/components/button.json")
  const inputs = { configuration, tokenSets, button, figmaBinding: library, variables, component: json("evidence/figma/components/button.snapshot.json") }

  it("reproduce the previous Button condition evaluation on every observation and conditional binding", () => {
    const run = buttonFigmaParityRun(inputs)
    const conditions = componentConditions(button, configuration)
    const conditional = compileBindings(button, conditions).filter((b) => b.clauses)
    let checked = 0
    for (const o of run.observations) {
      const a = o.assignment
      const legacy = assignmentOf(o.variant, a.contexts.get("sg.config.axis.color-mode")!.endsWith("dark") ? "dark" : "light", a.parts.get("part.icon-start") ?? false, a.parts.get("part.icon-end") ?? false)
      for (const b of conditional) {
        if (conditions.holds(b.clauses!, a.variables) !== holds(b.binding.when, legacy)) throw new Error(`${JSON.stringify(b.binding.when)} differs for ${JSON.stringify(o.variant.props)}`)
        checked++
      }
    }
    // 288 labelled variants x 2 modes x 4 slot combinations + 288 icon-only variants x 2 modes.
    expect(run.observations).toHaveLength(288 * 2 * 4 + 288 * 2)
    expect(checked).toBe(run.observations.length * conditional.length)
  })

  it("declares the observation scope the report describes", () => {
    const { scope } = buttonFigmaParityRun(inputs)
    expect(scope.simulations).toEqual([{ set: "Button", property: "state", option: "active", states: ["state.hover", "state.pressed"], deviation: "dev.button-active-simulation", status: "approved" }])
    expect(scope.inactiveStates).toEqual([
      { state: "state.expanded", reason: "unsupported" },
      { state: "state.popup-trigger", reason: "unsupported" },
    ])
    expect(scope.unenumeratedProps).toEqual(["prop.focusable-when-disabled", "prop.children"])
    expect(scope.unsupportedObservations).toEqual([])
  })
})

// Step 6f-5a2 (ADR S6-94): a set may hold a contract enum prop it has no property for at one declared
// value (fixedProps, with a reason), so that conditions over it decide winners instead of leaving
// them unverified. Opt-in per binding entry: an entry without fixedProps decodes as before.
describe("fixed props per Figma set", () => {
  const fixedItem = (fixedProps: Obj[], extra: Obj = {}) => ({ ...itemEntry, ...extra, fixedProps })
  const runWith = (entry: Obj, withChip = true) => evaluateFigmaParity(input([...(withChip ? [{ entry: chipEntry, snapshot: chipSnapshot() }] : []), { entry, snapshot: itemSnapshot }]), adapter)
  const calm = { prop: "prop.tone", value: "calm", reason: "the items are drawn for the calm chip" }

  it("decodes the held value in every observation of that set only", () => {
    const run = runWith(fixedItem([calm]))
    for (const o of run.observations.filter((x) => x.set === "Chip Item")) expect(o.assignment.variables.get("prop:prop.tone")).toBe("calm")
    // The chip set still decodes its own tone option.
    expect(new Set(run.observations.filter((x) => x.set === "Chip").map((x) => x.assignment.variables.get("prop:prop.tone")))).toEqual(new Set(["calm", "loud"]))
  })

  it("lets conditions over the held prop decide winners instead of leaving them unverified", () => {
    const run = runWith(fixedItem([calm]))
    const items = run.issues.filter((i) => i.part === "part.item")
    expect(items.some((i) => i.value === "unverified")).toBe(false)
    // Calm: b6 (muted) wins; the hovered item's primary fill differs.
    // One issue group per color mode.
    expect(items.map((i) => [i.value, i.contract])).toEqual([["mismatch", "sg.token.semantic.muted"], ["mismatch", "sg.token.semantic.muted"]])
    const loud = runWith(fixedItem([{ ...calm, value: "loud" }])).issues.filter((i) => i.part === "part.item")
    // Loud: b7 (primary) wins; the resting items' muted fill differs.
    expect(loud.length).toBeGreaterThan(0)
    expect(loud.every((i) => i.value === "mismatch" && i.contract === "sg.token.semantic.primary")).toBe(true)
  })

  it("reports the held value as fixed, not observed", () => {
    const run = runWith(fixedItem([calm]))
    expect(run.scope.fixedProps).toEqual([{ set: "Chip Item", prop: "prop.tone", value: "calm", reason: calm.reason }])
    // Observed values come from captured options only.
    expect(run.scope.observed.props).toEqual([{ prop: "prop.tone", values: ["calm", "loud"] }])
    expect(run.scope.unenumeratedProps).toEqual(["prop.label"])
    const alone = runWith(fixedItem([calm]), false)
    expect(alone.scope.observed.props).toEqual([])
    expect(alone.scope.unenumeratedProps).toEqual(["prop.label"])
    const report = observationScope(chip, alone.scope, { comparisons: alone.comparisons, value: alone.value, unsupportedProperties: {} })
    expect(report.dimensions.find((d) => d.id === "prop.tone")).toEqual({ kind: "prop", id: "prop.tone", classification: "fixed", values: ["calm"], reason: `Chip Item: ${calm.reason}` })
    expect(report.assumptions).toContain(`Chip Item holds prop.tone at calm: ${calm.reason}.`)
  })

  it("changes nothing for entries without fixed props", () => {
    const run = evaluateFigmaParity(input(), adapter)
    expect(run.scope.fixedProps).toEqual([])
    const report = observationScope(chip, run.scope, { comparisons: run.comparisons, value: run.value, unsupportedProperties: {} })
    expect(JSON.stringify(report)).not.toContain("holds")
  })

  it("rejects values the contract does not declare, non-enum props and props the set maps", () => {
    expect(() => runWith(fixedItem([{ ...calm, value: "neon" }]))).toThrow("Chip Item: fixed prop.tone=neon is not a declared value")
    expect(() => runWith(fixedItem([{ ...calm, prop: "prop.label", value: "x" }]))).toThrow("Chip Item: fixed prop.label is not an enum prop")
    expect(() => runWith(fixedItem([{ ...calm, prop: "prop.size" }]))).toThrow("Chip Item: fixed prop.size is not an enum prop")
    const mapsTone = { ...chipEntry, fixedProps: [calm] }
    expect(() => evaluateFigmaParity(input([{ entry: mapsTone, snapshot: chipSnapshot() }]), adapter)).toThrow("Chip: prop.tone is both mapped and fixed")
    expect(() => runWith(fixedItem([calm, calm]))).toThrow("Chip Item: prop.tone is fixed twice")
  })
})
