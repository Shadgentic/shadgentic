// The Figma library's options against shadcn's option data: each difference counts against the option that causes it.
import { describe, expect, it } from "vitest"
import type { Snapshot, SnapshotValue } from "@shadgentic/tokens"
import { optionParity, type ShadcnOptions } from "../src/option-parity.ts"

const color = (r: number, g: number, b: number): SnapshotValue => ({ color: { components: [r, g, b], alpha: 1 } })
const collection = (name: string, modes: string[]) => ({ name, modes, defaultMode: modes[0]!, private: { id: name } })
const variable = (c: string, name: string, values: Record<string, SnapshotValue>) => ({ collection: c, name, resolvedType: "COLOR" as const, inferredType: "color" as const, values, hiddenFromPublishing: false, private: { variableId: name, key: name } })
const snapshot = (sidebarDark: SnapshotValue): Snapshot =>
  ({
    collections: [collection("Mode", ["Light", "Dark"]), collection("Base Color", ["Neutral"]), collection("Theme", ["Base", "Rose"])],
    variables: [
      variable("Mode", "background", { Light: color(1, 1, 1), Dark: color(0, 0, 0) }),
      variable("Mode", "sidebar/background", { Light: color(1, 1, 1), Dark: sidebarDark }),
    ],
  }) as unknown as Snapshot
const shadcn: ShadcnOptions = {
  themes: [
    { name: "neutral", title: "Neutral", light: { background: "oklch(1 0 0)", sidebar: "oklch(1 0 0)" }, dark: { background: "oklch(0 0 0)", sidebar: "oklch(0 0 0)" } },
    { name: "rose", title: "Rose", light: {}, dark: { sidebar: "oklch(1 0 0)" } },
  ],
  radii: [],
  fonts: [],
}
const of = (r: ReturnType<typeof optionParity>, c: string, m: string) => r.find((x) => x.collection === c && x.mode === m)!

describe("optionParity", () => {
  it("reports only the option that differs from shadcn", () => {
    expect(optionParity(snapshot(color(0, 0, 0)), shadcn).filter((r) => r.mismatches.length)).toEqual([
      // The fixture's sidebar doesn't follow Rose, so only the theme differs.
      expect.objectContaining({ collection: "Theme", mode: "Rose", mismatches: [expect.stringContaining("Neutral + Rose dark sidebar")] }),
    ])
  })

  it("counts a value the theme sets against the theme, not the base colour", () => {
    const r = optionParity(snapshot(color(0, 0, 0)), shadcn)
    expect(of(r, "Base Color", "Neutral").mismatches).toEqual([])
    expect(of(r, "Theme", "Base").mismatches).toEqual([])
    expect(of(r, "Theme", "Rose").checked).toBe(1)
  })
})
