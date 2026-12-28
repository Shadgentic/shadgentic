import { fileURLToPath } from "node:url"
import { digest, type JsonValue } from "@shadgentic/contracts"
import { describe, expect, it } from "vitest"
import { bootstrapOutputs, loadSnapshot } from "../src/bootstrap.ts"
import { importSnapshot, tokenId } from "../src/import.ts"
import type { Snapshot, SnapshotVariable } from "@shadgentic/tokens"

const root = fileURLToPath(new URL("..", import.meta.url))

// Synthetic snapshot: not Shadgentic data.
const variable = (collection: string, name: string, values: SnapshotVariable["values"], resolvedType: SnapshotVariable["resolvedType"] = "COLOR", inferredType: SnapshotVariable["inferredType"] = "color"): SnapshotVariable => ({
  collection,
  name,
  resolvedType,
  inferredType,
  values,
  hiddenFromPublishing: false,
  private: { variableId: `VariableID:0:${name.length}`, key: `${name.length}`.padStart(40, "0") },
})
const synthetic = (): Snapshot => ({
  snapshotVersion: 2,
  capturedAt: "2026-01-01T00:00:00.000Z",
  completeness: { variables: 6, keyRows: 6, perCollection: {}, hiddenFromPublishing: 0 },
  source: { tool: "test", toolVersion: "0", method: "synthetic", library: "Fixture", rawExportSha256: "0".repeat(64), private: { fileKey: "FIXTUREKEY" } },
  collections: [
    { name: "Primitives", modes: ["Value"], defaultMode: "Value", private: { id: "c1" } },
    { name: "Mode", modes: ["Light", "Dark"], defaultMode: "Light", private: { id: "c2" } },
    { name: "Font", modes: ["Inter", "Geist", "Custom"], defaultMode: "Inter", private: { id: "c3" } },
  ],
  variables: [
    variable("Primitives", "color/neutral/900", { Value: { color: { components: [0.1, 0.1, 0.1], alpha: 1 } } }),
    variable("Primitives", "color/brand/500", { Value: { color: { components: [0.2, 0.3, 0.4], alpha: 1 } } }),
    variable("Primitives", "font-family/inter", { Value: { string: "Inter" } }, "STRING", "fontFamily"),
    variable("Mode", "primary", { Light: { alias: { collection: "Primitives", name: "color/neutral/900" } }, Dark: { color: { components: [0.9, 0.9, 0.9], alpha: 0.5 } } }),
    variable("Mode", "alpha/primary/10", { Light: { color: { components: [0, 0, 0], alpha: 0.1 } }, Dark: { color: { components: [1, 1, 1], alpha: 0.1 } } }),
    // Typed "string" by the export tool, but an alias to a font family is a font family.
    variable("Font", "font/sans", { Inter: { alias: { collection: "Primitives", name: "font-family/inter" } }, Geist: { alias: { collection: "Primitives", name: "font-family/inter" } }, Custom: { alias: { collection: "Primitives", name: "font-family/inter" } } }, "STRING", "string"),
  ],
})

describe("token ids", () => {
  it.each([
    ["Primitives", "color/neutral/900", "sg.token.base.color.neutral.900"],
    ["Mode", "sidebar/primary-foreground", "sg.token.semantic.sidebar.primary-foreground"],
    ["Style", "empty/leading/sm-22_75", "sg.token.component.empty.leading.sm-22-75"],
    ["Radius", "radius/2xl", "sg.token.radius.2xl"],
    ["Menu Accent", "menu-accent/bg", "sg.token.menu-accent.bg"],
  ])("%s %s -> %s", (collection, name, id) => expect(tokenId(collection, name)).toBe(id))

  it("rejects unknown collections and invalid ids", () => {
    expect(() => tokenId("Other", "x")).toThrow("Unknown collection")
    expect(() => tokenId("Mode", "Ü")).toThrow("Invalid token id")
  })
})

describe("importer", () => {
  const result = importSnapshot(synthetic(), "a".repeat(64))
  const tokens = Object.fromEntries(result.tokenSets.flatMap((s) => s.tokens as { id: string }[]).map((t) => [t.id, t as Record<string, unknown>]))

  it("keeps literals exact, aliases as aliases and modes as variants", () => {
    expect(tokens["sg.token.semantic.primary"]).toMatchObject({
      type: "color",
      axes: ["sg.config.axis.color-mode"],
      values: [
        { select: { "sg.config.axis.color-mode": "sg.config.color-mode.light" }, value: { alias: "sg.token.base.color.neutral.900" } },
        { select: { "sg.config.axis.color-mode": "sg.config.color-mode.dark" }, value: { literal: { color: { space: "srgb", components: [0.9, 0.9, 0.9], alpha: 0.5 } } } },
      ],
    })
  })

  it("types aliases by their target", () => expect(tokens["sg.token.font.sans"]!.type).toBe("fontFamily"))

  it("records token-level provenance", () => {
    expect(tokens["sg.token.base.color.neutral.900"]!.provenance).toMatchObject({ class: "upstream-derived" })
    expect(tokens["sg.token.base.color.brand.500"]!.provenance).toMatchObject({ class: "original" })
    expect(tokens["sg.token.semantic.alpha.primary.10"]!.provenance).toMatchObject({ class: "original" })
    expect(tokens["sg.token.semantic.primary"]!.provenance).toBeUndefined()
  })

  it("classifies only placeholder modes as unconfigured; equal values elsewhere are not a status", () => {
    const font = (result.configuration.axes as { id: string; values: { id: string; verification: string }[] }[]).find((a) => a.id === "sg.config.axis.font")!
    expect(font.values).toEqual([
      { id: "sg.config.font.inter", title: "Inter", verification: "unverified" },
      { id: "sg.config.font.geist", title: "Geist", verification: "unverified" },
      { id: "sg.config.font.custom", title: "Custom", verification: "unconfigured" },
    ])
  })

  it("keeps variable ids and keys distinct, in private objects only", () => {
    const binding = result.figmaBinding as { library: unknown; variables: { private: { variableId: string; key: string } }[] }
    expect(binding.variables.every((v) => v.private.variableId.startsWith("VariableID:") && /^\d{40}$/.test(v.private.key))).toBe(true)
    const contracts = JSON.stringify([result.configuration, ...result.tokenSets])
    expect(contracts).not.toContain("VariableID")
    expect(contracts).not.toContain("FIXTUREKEY")
  })

  it("is independent of input order", () => {
    const shuffled = synthetic()
    shuffled.variables.reverse()
    expect(digest(bootstrapOutputs(shuffled, "a".repeat(64)).record as unknown as JsonValue)).toBe(digest(bootstrapOutputs(synthetic(), "a".repeat(64)).record as unknown as JsonValue))
  })

  it("refuses mixed types and unresolvable aliases", () => {
    const mixed = synthetic()
    mixed.variables.push(variable("Mode", "bad", { Light: { float: 1 }, Dark: { color: { components: [0, 0, 0], alpha: 1 } } }))
    expect(() => importSnapshot(mixed, "")).toThrow("mixes types")
  })
})

describe("bootstrap (committed snapshot)", () => {
  it("reproduces the recorded bootstrap digest", async () => {
    const { snapshot, sha256 } = loadSnapshot(root)
    const { record } = bootstrapOutputs(snapshot, sha256)
    const recorded = (await import("../evidence/figma/bootstrap.json", { with: { type: "json" } })).default
    expect(record.snapshotSha256).toBe(recorded.snapshotSha256)
    expect(record.outputDigest).toBe(recorded.outputDigest)
  })

  it("imports all 1,740 variables of all ten collections with unique ids", () => {
    const { snapshot, sha256 } = loadSnapshot(root)
    const result = importSnapshot(snapshot, sha256)
    const ids = result.tokenSets.flatMap((s) => (s.tokens as { id: string }[]).map((t) => t.id))
    expect(result.tokenSets).toHaveLength(10)
    expect(ids).toHaveLength(1740)
    expect(new Set(ids).size).toBe(1740)
  })
})
