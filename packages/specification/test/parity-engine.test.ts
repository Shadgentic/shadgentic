import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { componentConditions } from "@shadgentic/validation"
import { describe, expect, it } from "vitest"
import { buttonCascadeTranslation } from "../src/button-parity.ts"
import { holds, type Assignment } from "./reference/legacy-button-conditions.ts"
import { compileBindings, evaluateCodeParity, rankedWinners, referenceWinner, type CodeParityAdapter } from "../src/parity/code-parity.ts"
import { assignmentsOf, describeAssignment, enumerationScope, type CanonicalAssignment } from "../src/parity/enumeration.ts"
import type { Evaluated } from "../src/code/values.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const configuration = json("contracts/configurations/shadgentic.json")
const tokenSets = readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`))
const button = json("contracts/components/button.json")
const website = json("bindings/code/website.json")

// A synthetic component that shares nothing with Button's variant or size: one enum prop, a
// boolean prop with a derived state, a number prop, interaction and semantic states, a verified
// and an unverified exclusion, mapped and unmapped optional parts, and three contexts of which
// the binding realizes two (color mode through modes, direction through a context mapping).
const synthetic = {
  id: "sg.component.synthetic",
  props: [
    { id: "prop.tone", type: "enum", values: ["calm", "loud", "muted"] },
    { id: "prop.checked", type: "boolean" },
    { id: "prop.count", type: "number" },
  ],
  states: [
    { id: "state.hover", kind: "interaction" },
    { id: "state.checked", kind: "derived", derivedFrom: { prop: "prop.checked", in: [true] } },
    { id: "state.open", kind: "semantic" },
  ],
  exclusions: [
    { states: ["state.hover", "state.open"], evidence: { verification: "verified" } },
    { states: ["state.checked", "state.open"], evidence: { verification: "unverified" } },
  ],
  parts: [
    { id: "part.root", cardinality: "1" },
    { id: "part.marker", cardinality: "0..1" },
    { id: "part.hint", cardinality: "0..1" },
  ],
  contexts: ["sg.config.axis.color-mode", "sg.config.axis.direction", "sg.config.axis.button-group"],
  tokenBindings: [
    { part: "part.root", property: "background-color", token: "sg.token.semantic.background", priority: 0 },
    { part: "part.root", property: "background-color", token: "sg.token.semantic.primary", priority: 10, when: { prop: "prop.tone", in: ["loud"] } },
    // Priority tie: contract order decides.
    { part: "part.root", property: "background-color", token: "sg.token.semantic.accent", priority: 10, when: { any: [{ state: "state.hover" }, { state: "state.checked" }] } },
    { part: "part.root", property: "color", token: "sg.token.semantic.foreground", priority: 0, when: { not: { part: "part.marker", present: true } } },
    { part: "part.root", property: "color", token: "sg.token.semantic.muted-foreground", priority: 5, when: { all: [{ context: "sg.config.axis.direction", in: ["sg.config.direction.rtl"] }, { part: "part.marker", present: true }] } },
    { part: "part.marker", property: "color", token: "sg.token.semantic.primary", priority: 0, when: { context: "sg.config.axis.color-mode", in: ["sg.config.color-mode.dark"] } },
  ],
}
const syntheticBinding = {
  id: "sg.binding.code.synthetic",
  modes: website.modes,
  tokens: website.tokens,
  components: [
    {
      use: { contract: synthetic.id },
      parts: [{ target: { part: "part.marker" }, transform: { name: "selector", params: { data: { name: "data-slot", value: "marker" } } } }],
      contexts: [{ target: { context: "sg.config.axis.direction" }, transform: { name: "selector", params: { attribute: { name: "dir" } } } }],
    },
  ],
}

const all = (c: Obj, b: Obj) => [...assignmentsOf(c, enumerationScope(c, configuration, b))]

describe("shared enumeration", () => {
  const scope = enumerationScope(synthetic, configuration, syntheticBinding)

  it("derives every dimension, denominator, assumption and exclusion from the contract and binding", () => {
    expect(scope.props).toEqual([{ id: "prop.tone", values: ["calm", "loud", "muted"] }])
    expect(scope.unenumeratedProps).toEqual([{ id: "prop.count", type: "number" }])
    expect(enumerationScope(button, configuration, website).unenumeratedProps).toEqual([
      { id: "prop.focusable-when-disabled", type: "boolean", default: false },
      { id: "prop.children", type: "content" },
    ])
    expect(scope.contexts.map((c) => c.axis)).toEqual(["sg.config.axis.color-mode", "sg.config.axis.direction"])
    expect(scope.fixedContexts).toEqual([{ axis: "sg.config.axis.button-group", value: "sg.config.button-group.standalone", reason: "sg.binding.code.synthetic does not realize sg.config.axis.button-group" }])
    expect(scope.parts).toEqual(["part.marker"])
    expect(scope.assumedPresent).toEqual(["part.hint"])
    expect(scope.excluded).toEqual([["state.hover", "state.open"]])
    // 2^3 state subsets minus the 2 containing hover+open; the unverified exclusion is enumerated.
    expect(scope.stateCombinations).toHaveLength(6)
    expect(scope.stateCombinations).toContainEqual(["state.checked", "state.open"])
    expect(scope.assignments).toBe(3 * 2 * 2 * 2 * 6)
    expect(all(synthetic, syntheticBinding)).toHaveLength(scope.assignments)
  })

  it("declares exactly the variables every assignment defines", () => {
    for (const a of all(synthetic, syntheticBinding)) expect([...a.variables.keys()].sort()).toEqual([...scope.variables].sort())
  })

  it("orders assignments deterministically, first dimension outermost", () => {
    const labels = all(synthetic, syntheticBinding).map((a) => describeAssignment(a, scope, { noParts: "none", noStates: "rest" }))
    expect(labels.slice(0, 7)).toEqual(["calm/light/ltr/none/rest", "calm/light/ltr/none/hover", "calm/light/ltr/none/checked", "calm/light/ltr/none/checked+hover", "calm/light/ltr/none/open", "calm/light/ltr/none/checked+open", "calm/light/ltr/marker/rest"])
    expect(labels.at(-1)).toBe("muted/dark/rtl/marker/checked+open")
    expect(new Set(labels).size).toBe(labels.length)
    expect(labels).toEqual(all(synthetic, syntheticBinding).map((a) => describeAssignment(a, scope, { noParts: "none", noStates: "rest" })))
  })

  it("sets condition variables for props, derived states, parts and every context", () => {
    const a = all(synthetic, syntheticBinding).find((x) => x.states.has("state.checked") && x.parts.get("part.marker"))!
    expect(Object.fromEntries(a.variables)).toMatchObject({
      "prop:prop.tone": "calm",
      "prop:prop.checked": true,
      "state:state.hover": false,
      "state:state.open": false,
      "part:part.root": true,
      "part:part.marker": true,
      "part:part.hint": true,
      "context:sg.config.axis.button-group": "sg.config.button-group.standalone",
    })
    expect(a.variables.has("state:state.checked")).toBe(false)
    expect(a.variables.has("prop:prop.count")).toBe(false)
  })

  it("rejects a component the binding does not map", () => {
    expect(() => enumerationScope(synthetic, configuration, website)).toThrow("does not map sg.component.synthetic")
  })
})

describe("shared condition evaluation and winner selection", () => {
  const conditions = componentConditions(synthetic, configuration)
  const compiled = compileBindings(synthetic, conditions)
  const pairs = [["part.root", "background-color"], ["part.root", "color"], ["part.marker", "color"]] as const

  it("selects the ranked winner exactly as the reference selection, with priority ties in contract order", () => {
    const scope = enumerationScope(synthetic, configuration, syntheticBinding)
    const ranked = rankedWinners(compiled, conditions, pairs, new Set(scope.variables))
    let checked = 0
    for (const a of all(synthetic, syntheticBinding))
      for (const [i, [part, property]] of pairs.entries()) {
        expect(ranked(a, i)).toBe(referenceWinner(compiled, conditions, a, part, property))
        checked++
      }
    expect(checked).toBe(144 * 3)
    const loudHover = all(synthetic, syntheticBinding).find((a) => a.props.get("prop.tone") === "loud" && a.states.has("state.hover"))!
    expect(referenceWinner(compiled, conditions, loudHover, "part.root", "background-color")!.token).toBe("sg.token.semantic.primary")
    const calmChecked = all(synthetic, syntheticBinding).find((a) => a.props.get("prop.tone") === "calm" && a.states.has("state.checked"))!
    expect(referenceWinner(compiled, conditions, calmChecked, "part.root", "background-color")!.token).toBe("sg.token.semantic.accent")
    const lightMarker = all(synthetic, syntheticBinding).find((a) => a.contexts.get("sg.config.axis.color-mode") === "sg.config.color-mode.light")!
    expect(referenceWinner(compiled, conditions, lightMarker, "part.marker", "color")).toBeUndefined()
  })

  it("reproduces the legacy Button condition evaluation on every assignment and binding", () => {
    const c = componentConditions(button, configuration)
    const compiledButton = compileBindings(button, c)
    const legacy = (a: CanonicalAssignment): Assignment => ({
      variant: a.props.get("prop.variant")!,
      size: a.props.get("prop.size")!,
      mode: a.contexts.get("sg.config.axis.color-mode")!.slice("sg.config.color-mode.".length) as "light" | "dark",
      dir: a.contexts.get("sg.config.axis.direction")!.slice("sg.config.direction.".length) as "ltr" | "rtl",
      iconStart: a.parts.get("part.icon-start")!,
      iconEnd: a.parts.get("part.icon-end")!,
      states: new Set([...a.states].map((s) => s.slice("state.".length))) as Assignment["states"],
    })
    const conditional = compiledButton.filter((b) => b.clauses)
    let checked = 0
    for (const a of all(button, website)) {
      const l = legacy(a)
      for (const b of conditional) {
        if (c.holds(b.clauses!, a.variables) !== holds(b.binding.when, l)) throw new Error(`${JSON.stringify(b.binding.when)} differs at ${JSON.stringify(l)}`)
        checked++
      }
    }
    expect(checked).toBe(73728 * conditional.length)
  })

  it("keeps unsupported conditions unverified: invalid conditions and variables outside the scope throw", () => {
    expect(() => conditions.compile({ prop: "prop.count", in: [1] })).toThrow("cannot be used in conditions")
    expect(() => conditions.compile({ prop: "prop.tone", in: ["loudest"] })).toThrow("is not a value")
    expect(() => conditions.compile({ state: "state.unknown" })).toThrow("Unknown state")
    expect(() => conditions.compile({ part: "part.root", present: false })).toThrow("always present")
    expect(() => conditions.compile({ context: "sg.config.axis.style", in: ["sg.config.style.nova"] })).toThrow("not declared in contexts")
    const scopeVariables = new Set(enumerationScope(synthetic, configuration, syntheticBinding).variables)
    expect(() => conditions.predicate(conditions.compile({ prop: "prop.checked", in: [true] }), new Set([...scopeVariables].filter((k) => k !== "prop:prop.checked")))).toThrow('Unsupported condition variable "prop:prop.checked"')
    // A boolean prop with no derived state is not enumerated: evaluating it is unsupported, never false.
    const a = all(synthetic, syntheticBinding)[0]!
    const bare = componentConditions({ ...synthetic, states: synthetic.states.filter((s) => s.id !== "state.checked") }, configuration)
    expect(() => bare.holds(bare.compile({ prop: "prop.checked", in: [true] }), new Map([...a.variables].filter(([k]) => k !== "prop:prop.checked")))).toThrow('Unsupported condition variable "prop:prop.checked"')
  })
})

describe("shared code parity core", () => {
  const ev = (refs: string[]): Evaluated => ({ value: { kind: "color", color: { space: "srgb", components: [0, 0, 0], alpha: 1 } } as never, refs, ops: [] })
  // Synthetic code: background follows tone; marker color only when the marker is present.
  const code = (a: CanonicalAssignment) =>
    new Map<string, Evaluated | undefined>([
      ["part.root|background-color", ev([a.props.get("prop.tone") === "loud" ? "--primary" : "--background"])],
      ["part.root|color", ev(["--foreground"])],
      ["part.marker|color", a.parts.get("part.marker") ? ev(["--primary"]) : undefined],
    ])
  const adapter = (): CodeParityAdapter => ({
    properties: [["part.root", "background-color"], ["part.root", "color"], ["part.marker", "color"]],
    labels: { noParts: "none", noStates: "rest" },
    code,
    evaluator: () => code,
  })
  const input = { component: synthetic, configuration, tokenSets, codeBinding: syntheticBinding }

  it("reports exact denominators, deterministic groups and identical memoized and uncached results", () => {
    const memo = evaluateCodeParity(input, adapter)
    expect(memo.assignments).toBe(144)
    expect(Object.values(memo.value).reduce((n, v) => n + v, 0)).toBe(memo.comparisons)
    expect(JSON.stringify(memo)).toBe(JSON.stringify(evaluateCodeParity(input, adapter, { memoize: false })))
    expect(JSON.stringify(memo)).toBe(JSON.stringify(evaluateCodeParity(input, adapter)))
    // Hover/checked select accent; the code still references --background, so the reference differs.
    const accent = memo.issues.find((i) => i.contract === "sg.token.semantic.accent" && i.dependency === "different-reference")
    expect(accent?.examples[0]).toBe("calm/light/ltr/none/hover")
    // Marker color without a contract winner in light mode is not represented on the contract side.
    expect(memo.issues.some((i) => i.part === "part.marker" && i.value === "not-represented" && i.side === "contract")).toBe(true)
  })

  it("never applies Button assumptions to an unrelated contract", () => {
    const { scope } = evaluateCodeParity(input, adapter)
    expect(() => buttonCascadeTranslation(synthetic, syntheticBinding, scope)).toThrow()
    expect(scope.props.map((p) => p.id)).not.toContain("prop.variant")
    expect(scope.assumedPresent).not.toContain("part.icon")
  })

  it("rejects selectors the Button cascade does not support", () => {
    const changed = structuredClone(website)
    const entry = changed.components.find((c: Obj) => c.use.contract === button.id)
    entry.states[0].transform.params = { pseudo: "focus-within" }
    expect(() => buttonCascadeTranslation(button, changed, enumerationScope(button, configuration, changed))).toThrow("Unsupported cascade selector :focus-within")
  })

  it("fails when a component has no realized color mode or root part", () => {
    expect(() => evaluateCodeParity({ ...input, codeBinding: { ...syntheticBinding, modes: [] } }, adapter)).toThrow("color-mode")
    expect(() => evaluateCodeParity({ ...input, component: { ...synthetic, parts: synthetic.parts.filter((p) => p.id !== "part.root") } }, adapter)).toThrow("root part")
  })
})
