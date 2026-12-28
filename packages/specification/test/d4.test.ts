import { describe, expect, it } from "vitest"
import type { ResolvedValue } from "@shadgentic/tokens"
import { analyzeD4 } from "../src/d4.ts"
import type { Snapshot, SnapshotVariable } from "@shadgentic/tokens"

// Synthetic data: not Shadgentic specification data.
const red: ResolvedValue = { type: "color", color: { space: "srgb", components: [0.8, 0.1, 0.1], alpha: 1 } }
const gray: ResolvedValue = { type: "color", color: { space: "srgb", components: [0.5, 0.5, 0.5], alpha: 1 } }
const v = (collection: string, name: string, values: SnapshotVariable["values"], resolvedType: SnapshotVariable["resolvedType"] = "COLOR"): SnapshotVariable => ({
  collection, name, resolvedType, inferredType: resolvedType === "COLOR" ? "color" : "number", values, hiddenFromPublishing: false, private: { variableId: name, key: name },
})
const snapshot = (variables: SnapshotVariable[]): Snapshot => ({
  snapshotVersion: 2, capturedAt: "", completeness: { variables: 0, keyRows: 0, perCollection: {}, hiddenFromPublishing: 0 },
  source: { tool: "", toolVersion: "", method: "", library: "", rawExportSha256: "", private: { fileKey: "" } },
  collections: [], variables,
})
const base = [
  v("Primitives", "opacity/10", { Value: { float: 10 } }, "FLOAT"),
  v("Primitives", "opacity/20", { Value: { float: 20 } }, "FLOAT"),
  v("Mode", "danger", { Light: { alias: { collection: "Primitives", name: "x" } }, Dark: { alias: { collection: "Primitives", name: "x" } } }),
  v("Mode", "muted", { Light: { alias: { collection: "Primitives", name: "y" } }, Dark: { alias: { collection: "Primitives", name: "y" } } }),
  v("Mode", "accent", { Light: { alias: { collection: "Primitives", name: "y" } }, Dark: { alias: { collection: "Primitives", name: "y" } } }),
]
const raw = (name: string, rgb: number[], light: number, dark: number) =>
  v("Mode", name, { Light: { color: { components: rgb as [number, number, number], alpha: light } }, Dark: { color: { components: rgb as [number, number, number], alpha: dark } } })
const run = (variables: SnapshotVariable[], code?: string) =>
  analyzeD4({
    snapshot: snapshot([...base, ...variables]),
    resolve: (id) => (id === "t.danger" ? red : id === "t.muted" || id === "t.accent" ? gray : undefined),
    tokenOf: new Map([...base, ...variables].map((x) => [`${x.collection}::${x.name}`, `t.${x.name.replace(/\//g, ".")}`])),
    cssNameOf: new Map([["t.danger", "danger"], ["t.muted", "muted"], ["t.accent", "accent"]]),
    componentSource: (c) => (code !== undefined && c === "widget" ? { path: "widget.tsx", text: code } : undefined),
  })

describe("D4 analysis", () => {
  it("replaces a literal when value and code agree in every mode", () => {
    const [f] = run([raw("component/widget/bg", [0.8, 0.1, 0.1], 0.1, 0.2)], `"bg-danger/10 dark:bg-danger/20"`)
    expect(f).toMatchObject({ status: "replaced", modes: [{ mode: "Light", status: "verified", value: { derive: { op: "alpha", args: [{ ref: "t.danger" }, { number: 0.1 }] } } }, { mode: "Dark", status: "verified" }] })
  })

  it("keeps the literal when code does not express the relationship in a mode", () => {
    const [f] = run([raw("component/widget/bg", [0.8, 0.1, 0.1], 0.1, 0.2)], `"bg-danger/10"`)
    expect(f).toMatchObject({ status: "kept-raw", modes: [{ status: "verified" }, { status: "candidate" }] })
  })

  it("never guesses without code, and reports ambiguity", () => {
    expect(run([raw("component/widget/bg", [0.8, 0.1, 0.1], 0.1, 0.1)])[0]).toMatchObject({ status: "kept-raw", reason: "no component code to corroborate the relationship" })
    expect(run([raw("component/widget/bg", [0.5, 0.5, 0.5], 0.1, 0.1)], `"bg-muted/10 bg-accent/10"`)[0]!.modes[0]).toMatchObject({ status: "ambiguous" })
  })

  it("requires the state to match", () => {
    expect(run([raw("component/widget/bg-hover", [0.8, 0.1, 0.1], 0.1, 0.1)], `"bg-danger/10"`)[0]).toMatchObject({ status: "kept-raw" })
    expect(run([raw("component/widget/bg-hover", [0.8, 0.1, 0.1], 0.1, 0.1)], `"hover:bg-danger/10"`)[0]).toMatchObject({ status: "replaced" })
  })

  it("rejects factors that are not opacity steps", () => {
    expect(run([raw("component/widget/bg", [0.8, 0.1, 0.1], 0.13, 0.13)], `"bg-danger/13"`)[0]).toMatchObject({ status: "kept-raw" })
  })
})
