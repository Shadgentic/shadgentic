import { describe, expect, it } from "vitest"
import { compareValues, PARITY_TOLERANCES } from "../src/compare.ts"
import { resolveConfiguration } from "../src/configuration.ts"
import { createResolver, type Resolution } from "../src/evaluate.ts"
import { consumersFrom, dependenciesOf, impactOf } from "../src/graph.ts"
import { buildModel } from "../src/model.ts"
import { serializeResolved } from "../src/serialize.ts"
import { configuration, tokens } from "./fixtures.ts"

const model = buildModel([configuration], [tokens])
const LIGHT = { "sg.config.axis.color-mode": "sg.config.color-mode.light" }
const DARK = { "sg.config.axis.color-mode": "sg.config.color-mode.dark" }
const resolverFor = (id: string, runtime: Record<string, string> = LIGHT, dimensions?: { rootFontSizePx: number; emBasisPx?: number }) => {
  const c = resolveConfiguration(model, id, runtime)
  if (!c.ok) throw new Error(c.diagnostics.map((d) => d.message).join())
  return createResolver(model, c.selection, { dimensions })
}
const codes = (r: Resolution) => (r.status === "unresolved" ? r.diagnostics.map((d) => d.code) : [])

describe("configuration resolution", () => {
  it("applies own selection, then extends, then defaults, plus runtime axes", () => {
    const b = resolveConfiguration(model, "sg.config.b", DARK)
    expect(b.ok && Object.fromEntries(b.selection)).toEqual({ "sg.config.axis.style": "sg.config.style.b", ...DARK })
    const base = resolveConfiguration(model, "sg.config.base")
    expect(base.ok && Object.fromEntries(base.selection)).toEqual({ "sg.config.axis.style": "sg.config.style.a" })
  })

  it.each([
    ["sg.config.missing", {}, "unknown"],
    ["sg.config.loop-a", {}, "cycle"],
    ["sg.config.base", { "sg.config.axis.style": "sg.config.style.b" }, "selected by the configuration"],
    ["sg.config.base", { "sg.config.axis.color-mode": "sg.config.style.b" }, "not a value"],
  ])("rejects %s with %j", (id, runtime, fragment) => {
    const r = resolveConfiguration(model, id, runtime as Record<string, string>)
    expect(r.ok).toBe(false)
    expect(!r.ok && r.diagnostics[0]!.message).toContain(fragment)
  })
})

describe("token resolution", () => {
  it("resolves aliases per color mode", () => {
    const light = resolverFor("sg.config.base", LIGHT).resolve("sg.token.color.primary")
    const dark = resolverFor("sg.config.base", DARK).resolve("sg.token.color.primary")
    expect(light.status === "resolved" && light.value).toEqual({ type: "color", color: { space: "srgb", components: [0, 0, 0], alpha: 1 } })
    expect(dark.status === "resolved" && dark.value).toEqual({ type: "color", color: { space: "srgb", components: [1, 1, 1], alpha: 1 } })
    expect(light.dependencies).toEqual(["sg.token.base.black"])
  })

  it("evaluates alpha, color-mix, multiply, min and max", () => {
    const r = resolverFor("sg.config.base")
    const value = (id: string) => {
      const x = r.resolve(id)
      if (x.status !== "resolved") throw new Error(JSON.stringify(x))
      return serializeResolved(x.value)
    }
    expect(value("sg.token.color.primary.alpha.80")).toEqual({ type: "color", space: "srgb", components: [0, 0, 0], alpha: 0.8 })
    expect(value("sg.token.color.mix")).toMatchObject({ space: "oklab", components: [0.5, 0, 0], alpha: 1 })
    expect(value("sg.token.radius.md")).toEqual({ type: "dimension", value: 0.5, unit: "rem" })
    expect(value("sg.token.radius.sm")).toEqual({ type: "dimension", value: 0.5, unit: "rem" })
    expect(value("sg.token.scale")).toEqual({ type: "number", value: 2 })
  })

  it("uses the explicit root font size", () => {
    const r = resolverFor("sg.config.base", LIGHT, { rootFontSizePx: 10 })
    const x = r.resolve("sg.token.radius.sm")
    // 0.5 rem = 5 px at a 10 px root, which is below 12 px.
    expect(x.status === "resolved" && serializeResolved(x.value)).toEqual({ type: "dimension", value: 0.5, unit: "rem" })
    const y = resolverFor("sg.config.base", LIGHT, { rootFontSizePx: 40 }).resolve("sg.token.radius.sm")
    // 0.5 rem = 20 px at a 40 px root, so 12 px (0.3 rem) wins.
    expect(y.status === "resolved" && serializeResolved(y.value)).toEqual({ type: "dimension", value: 0.3, unit: "rem" })
  })

  it("needs an explicit em basis and never guesses one", () => {
    expect(codes(resolverFor("sg.config.base").resolve("sg.token.gap.em"))).toEqual(["SG-E007"])
    const r = resolverFor("sg.config.base", LIGHT, { rootFontSizePx: 16, emBasisPx: 14 }).resolve("sg.token.gap.em")
    expect(r.status === "resolved" && serializeResolved(r.value)).toEqual({ type: "dimension", value: 18, unit: "px" })
  })

  it.each([
    ["sg.token.huge", ["SG-E010"]],
    ["sg.token.bad-fraction", ["SG-E009"]],
    ["sg.token.wrong-type", ["SG-E005"]],
    ["sg.token.dangling", ["SG-E001", "SG-E012"]],
    ["sg.token.on-dangling", ["SG-E001", "SG-E012", "SG-E012"]],
    ["sg.token.missing", ["SG-E001"]],
  ])("reports %s as unresolved with %j and no value", (id, expected) => {
    const r = resolverFor("sg.config.base").resolve(id)
    expect(r.status).toBe("unresolved")
    expect("value" in r).toBe(false)
    expect(codes(r).sort()).toEqual([...expected].sort())
  })

  it("requires the token's axis to be selected", () => {
    const c = resolveConfiguration(model, "sg.config.base")
    const r = createResolver(model, c.ok ? c.selection : new Map()).resolve("sg.token.color.primary")
    expect(codes(r)).toEqual(["SG-E003"])
  })

  it("reports a missing variant for the selected value", () => {
    expect(codes(resolverFor("sg.config.b").resolve("sg.token.style-only-a"))).toEqual(["SG-E004"])
  })

  it("detects cycles per resolved configuration", () => {
    const a = resolverFor("sg.config.base")
    expect(codes(a.resolve("sg.token.cycle.x"))).toContain("SG-E002")
    expect(codes(a.resolve("sg.token.cycle.y"))).toContain("SG-E002")
    const b = resolverFor("sg.config.b")
    expect(b.resolve("sg.token.cycle.x").status).toBe("resolved")
    expect(b.resolve("sg.token.cycle.y").status).toBe("resolved")
  })

  it("is deterministic and independent of input order", () => {
    const run = (m: ReturnType<typeof buildModel>) => {
      const c = resolveConfiguration(m, "sg.config.base", LIGHT)
      const r = createResolver(m, c.ok ? c.selection : new Map())
      return JSON.stringify([...m.tokens.keys()].sort().map((id) => {
        const x = r.resolve(id)
        return x.status === "resolved" ? serializeResolved(x.value) : x.diagnostics
      }))
    }
    const reversed = buildModel([configuration], [{ ...tokens, tokens: [...tokens.tokens].reverse() }])
    expect(run(reversed)).toBe(run(model))
  })
})

describe("dependency graph and impact", () => {
  it("lists dependencies per selection and conservatively without one", () => {
    const c = resolveConfiguration(model, "sg.config.b", LIGHT)
    expect(dependenciesOf(model, "sg.token.cycle.x", c.ok ? c.selection : undefined)).toEqual([])
    expect(dependenciesOf(model, "sg.token.cycle.x")).toEqual(["sg.token.cycle.y"])
    expect(dependenciesOf(model, "sg.token.radius.sm")).toEqual(["sg.token.radius.base", "sg.token.radius.md"])
  })

  it("computes impact on tokens, component bindings and platform mappings", () => {
    const consumers = consumersFrom(
      [{ id: "sg.component.x", tokenBindings: [{ id: "binding.r", part: "part.root", property: "radius", priority: 0, token: "sg.token.radius.sm" }] } as never],
      [{ id: "sg.binding.code.x", tokens: [{ token: "sg.token.radius.md" }] } as never],
    )
    expect(impactOf(model, "sg.token.radius.base", consumers)).toEqual({
      tokens: ["sg.token.radius.md", "sg.token.radius.sm"],
      componentBindings: [{ component: "sg.component.x", binding: "binding.r", token: "sg.token.radius.sm" }],
      platformMappings: [{ binding: "sg.binding.code.x", platformName: "sg.token.radius.md", token: "sg.token.radius.md" }],
    })
  })
})

describe("parity comparison", () => {
  const color = (r: number) => ({ type: "color" as const, color: { space: "srgb" as const, components: [r, 0, 0] as [number, number, number], alpha: 1 } })

  it("applies the declared channel tolerance exactly", () => {
    expect(compareValues(color(0.5), color(0.5 + PARITY_TOLERANCES.colorChannel * 0.99)).status).toBe("match")
    expect(compareValues(color(0.5), color(0.5 + PARITY_TOLERANCES.colorChannel * 1.01)).status).toBe("mismatch")
  })

  it("compares across color spaces and reports deltaEOK", () => {
    const red = color(1)
    const oklchRed = { type: "color" as const, color: { space: "oklch" as const, components: [0.627955, 0.257683, 29.233885] as [number, number, number], alpha: 1 } }
    const r = compareValues(red, oklchRed)
    expect(r.status).toBe("match")
    expect(r.status !== "incomparable" && r.details.deltaEOK).toBeLessThan(1e-5)
  })

  it("compares dimensions in px and refuses without context", () => {
    const rem = { type: "dimension" as const, dimension: { value: 1, unit: "rem" as const } }
    expect(compareValues(rem, { type: "dimension", dimension: { value: 16, unit: "px" } }).status).toBe("match")
    expect(compareValues({ type: "dimension", dimension: { value: 1, unit: "em" } }, rem).status).toBe("incomparable")
  })

  it("keeps tolerances fixed", () => {
    expect(Object.isFrozen(PARITY_TOLERANCES)).toBe(true)
    expect(PARITY_TOLERANCES).toEqual({ colorChannel: 0.002, alpha: 0.001, dimensionPx: 1e-6, number: 1e-6 })
  })
})
