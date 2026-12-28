import { describe, expect, it } from "vitest"
import { captureSource } from "../src/parity/figma/capture.ts"
import { normalizeCapture, snapshotFileName, UNRESOLVED_VARIABLE } from "../src/parity/figma/normalize.ts"

type Obj = Record<string, any>

// A read-only Figma object graph: every object is frozen behind a proxy that throws on any
// write, and only the read APIs the capture needs exist. Any other call fails.
const writes: string[] = []
function readOnly<T extends object>(o: T, path = "figma"): T {
  return new Proxy(o, {
    get(target, key) {
      const v = Reflect.get(target, key)
      return v && typeof v === "object" ? readOnly(v, `${path}.${String(key)}`) : v
    },
    set(_t, key) {
      writes.push(`${path}.${String(key)}`)
      throw new Error(`write to ${path}.${String(key)}`)
    },
    defineProperty(_t, key) {
      writes.push(`${path}.${String(key)}`)
      throw new Error(`define ${path}.${String(key)}`)
    },
    deleteProperty(_t, key) {
      writes.push(`${path}.${String(key)}`)
      throw new Error(`delete ${path}.${String(key)}`)
    },
  })
}

const paint = (r: number, variable?: string) => ({ type: "SOLID", visible: true, color: { r, g: r, b: r }, opacity: 1, ...(variable ? { boundVariables: { color: { id: variable } } } : {}) })
const frame = (name: string, extra: Obj = {}): Obj => ({
  name,
  type: "FRAME",
  width: 10,
  height: 10,
  layoutMode: "HORIZONTAL",
  paddingLeft: 1,
  paddingRight: 1,
  paddingTop: 0,
  paddingBottom: 0,
  itemSpacing: 0,
  topLeftRadius: 0,
  topRightRadius: 0,
  bottomRightRadius: 0,
  bottomLeftRadius: 0,
  strokeTopWeight: 1,
  strokeRightWeight: 1,
  strokeBottomWeight: 1,
  strokeLeftWeight: 1,
  opacity: 1,
  visible: true,
  fills: [],
  strokes: [],
  effects: [],
  effectStyleId: "",
  boundVariables: {},
  componentPropertyReferences: {},
  children: [],
  findOne(test: (n: Obj) => boolean) {
    const walk = (n: Obj): Obj | null => {
      for (const c of n.children ?? []) {
        if (test(c)) return c
        const d = walk(c)
        if (d) return d
      }
      return null
    }
    return walk(this)
  },
  ...extra,
})

const variant = (tone: string, state: string, id: string) =>
  frame(`tone=${tone}, state=${state}`, {
    type: "COMPONENT",
    id,
    variantProperties: { tone, state },
    fills: [paint(0.1, tone === "loud" ? "VariableID:syn:1" : "VariableID:syn:unknown")],
    boundVariables: { fills: [{ id: tone === "loud" ? "VariableID:syn:1" : "VariableID:syn:unknown" }] },
    children: [frame("label", { children: [frame("text", { type: "TEXT", fontSize: 12, fontName: { family: "Inter", style: "Medium" }, lineHeight: { unit: "PIXELS", value: 16 }, fontWeight: 500, textDecoration: "NONE", textStyleId: "" })] })],
  })

function fakeFigma(variants: Obj[], standalone: Obj[] = []) {
  const set = frame("Chip", {
    type: "COMPONENT_SET",
    id: "1:1",
    key: "setkey",
    description: "",
    documentationLinks: [],
    defaultVariant: { name: "tone=calm, state=rest" },
    componentPropertyDefinitions: {
      tone: { type: "VARIANT", defaultValue: "calm", variantOptions: ["calm", "loud"] },
      state: { type: "VARIANT", defaultValue: "rest", variantOptions: ["rest", "hover"] },
    },
    children: variants,
  })
  return readOnly({
    loadAllPagesAsync: async () => undefined,
    getStyleByIdAsync: async () => null,
    // Type-aware: sets, and standalone components (variants of a set are not standalone).
    root: { findAllWithCriteria: ({ types }: { types: string[] }) => [...(types.includes("COMPONENT_SET") ? [set] : []), ...(types.includes("COMPONENT") ? [...variants.map((v) => ({ ...v, parent: { type: "COMPONENT_SET" } })), ...standalone] : [])] },
  })
}

async function capture(variants: Obj[], only?: Record<string, string[]>) {
  const run = new Function("figma", `return (async () => {${captureSource("Chip", only)}})()`) as (f: unknown) => Promise<Obj>
  return run(fakeFigma(variants))
}

const all = () => [variant("loud", "hover", "2:4"), variant("calm", "rest", "2:1"), variant("calm", "hover", "2:2"), variant("loud", "rest", "2:3")]
const names = new Map([["VariableID:syn:1", "Mode/primary"]])
const normalize = (c: Obj) => normalizeCapture(c.result, { capturedAt: "2026-11-26T00:00:00Z", rawCaptureSha256: "0".repeat(64), variableNames: names, variableSnapshot: "evidence/figma/variables.snapshot.json" })

describe("read-only Figma capture", () => {
  const ASSIGNMENT = /[\w)\]]\s*\.\s*[A-Za-z_$][\w$]*\s*(?:[+\-*/]?=)(?!=)/
  const WRITE_API = /\b(create[A-Z]\w*|remove|appendChild|insertChild|setProperties|setBoundVariable\w*|setPluginData|setSharedPluginData|setRelaunchData|resize\w*|setValueForMode|swapComponent|detachInstance|commitUndo|import\w*Async|setCurrentPageAsync|closePlugin|notify)\s*\(|\.set[A-Z]\w*\s*\(/

  it("contains no member assignment or Figma write API", () => {
    const src = captureSource("Button", { size: ["icon"] })
    expect(src).not.toMatch(ASSIGNMENT)
    expect(src).not.toMatch(WRITE_API)
    // The patterns catch the writes they are meant to catch.
    for (const w of ["node.name = 'x'", "n.fills[0].color.r += 1", "figma.createRectangle()", "node.remove()", "n.setBoundVariable('width', v)", "inst.setProperties({})", "figma.currentPage.appendChild(n)"]) expect(ASSIGNMENT.test(w) || WRITE_API.test(w)).toBe(true)
  })

  it("runs against a read-only object graph without any write and selects variants exactly", async () => {
    writes.length = 0
    const full = await capture(all())
    expect(writes).toEqual([])
    expect(full.result.variants).toHaveLength(4)
    const some = await capture(all(), { tone: ["loud"] })
    expect(some.result.variants.map((v: Obj) => v.props.tone)).toEqual(["loud", "loud"])
    expect(writes).toEqual([])
  })

  it("reports a missing or ambiguous component set instead of guessing", async () => {
    const run = new Function("figma", `return (async () => {${captureSource("Missing")}})()`) as (f: unknown) => Promise<Obj>
    expect(await run(fakeFigma(all()))).toEqual({ error: "expected exactly one component set or standalone component named Missing, found 0" })
  })

  it("captures a standalone component as a one-variant set with no variant properties", async () => {
    writes.length = 0
    const caption = frame("Caption", { type: "COMPONENT", id: "3:1", key: "captionkey", description: "", documentationLinks: [], componentPropertyDefinitions: { Text: { type: "TEXT", defaultValue: "x" } }, children: [frame("text", { type: "TEXT", fontSize: 14, fontName: { family: "Inter", style: "Regular" }, lineHeight: { unit: "PIXELS", value: 20 }, fontWeight: 400, textDecoration: "NONE", textStyleId: "" })] })
    const run = new Function("figma", `return (async () => {${captureSource("Caption")}})()`) as (f: unknown) => Promise<Obj>
    const r = await run(fakeFigma(all(), [caption]))
    expect(writes).toEqual([])
    expect([r.result.set.standalone, r.result.set.defaultVariant, r.result.variants.length, r.result.variants[0].props]).toEqual([true, null, 1, {}])
    const { snapshot, completeness } = normalize(r)
    expect(completeness).toEqual({ variants: 1, expected: 1, cartesian: true, unresolvedVariables: 0 })
    expect(snapshot.source.method).toContain("Caption standalone component")
    expect(snapshot.componentSet.private).toEqual({ nodeId: "3:1", key: "captionkey" })
    // A component set keeps precedence over a same-named standalone component.
    const set = await (new Function("figma", `return (async () => {${captureSource("Chip")}})()`) as (f: unknown) => Promise<Obj>)(fakeFigma(all(), [{ ...caption, name: "Chip" }]))
    expect(set.result.variants).toHaveLength(4)
  })
})

describe("snapshot normalization", () => {
  it("orders variants by option order independently of capture order", async () => {
    const a = normalize(await capture(all())).snapshot
    const b = normalize(await capture([...all()].reverse())).snapshot
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(a.variants.map((v) => `${v.props.tone}/${v.props.state}`)).toEqual(["calm/rest", "calm/hover", "loud/rest", "loud/hover"])
  })

  it("names known variables, marks unknown ones without exposing their ids, and keeps identifiers private", async () => {
    const { snapshot, completeness } = normalize(await capture(all()))
    expect(completeness).toEqual({ variants: 4, expected: 4, cartesian: true, unresolvedVariables: 1 })
    expect(snapshot.variants.find((v) => v.props.tone === "loud")!.root.fills[0]!.variable).toBe("Mode/primary")
    expect(snapshot.variants.find((v) => v.props.tone === "calm")!.root.variables.fills).toEqual([UNRESOLVED_VARIABLE])
    expect(snapshot.componentSet.private).toEqual({ nodeId: "1:1", key: "setkey", unresolvedVariableIds: ["VariableID:syn:unknown"] })
    const publicPart = JSON.stringify({ ...snapshot, componentSet: { ...snapshot.componentSet, private: undefined }, variants: snapshot.variants.map((v) => ({ ...v, private: undefined })) })
    expect(publicPart).not.toMatch(/VariableID:|"\d+:\d+"|setkey/)
    expect(snapshot.variants.every((v) => /^\d+:\d+$/.test(v.private.nodeId))).toBe(true)
  })

  it("records missing and duplicated variants instead of filling them in", async () => {
    const { snapshot, completeness } = normalize(await capture([variant("calm", "rest", "2:1"), variant("calm", "rest", "2:9"), variant("loud", "hover", "2:4")]))
    expect(completeness).toMatchObject({ variants: 3, expected: 4, cartesian: false, missing: ["calm|hover", "loud|rest"], duplicates: ["calm|rest"] })
    expect(snapshot.variants).toHaveLength(3)
  })

  it("names snapshot files after the component set", () => {
    expect(snapshotFileName("Button")).toBe("button.snapshot.json")
    expect(snapshotFileName("Toggle Group Item")).toBe("toggle-group-item.snapshot.json")
  })
})
