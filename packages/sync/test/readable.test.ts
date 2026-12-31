// The readable layer flipped for the canonical choice (a company's specification): values unchanged,
// a valid specification, a stylesheet where shadcn's variables follow the readable ones, and a code
// change to a readable token that reaches the stylesheet through its declaration alone.

import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { serializeResolved } from "@shadgentic/tokens"
import { runValidation } from "@shadgentic/validation"
import { canonicalResolvers, catchUp, stylesheetAfter, connectedTokens, detectFigmaChanges, figmaUpdates, readiness, setUp, governedStylesheet, modelOf, proposeFromCode, readableSnapshot, readSpecification, reviewProposal, tokenSetsOf, verifyCss, withReadableLayer, writeGovernedCss } from "../src/index.ts"

type Obj = Record<string, any>
const repo = fileURLToPath(new URL("../../..", import.meta.url))
const spec = readSpecification(join(repo, "packages/specification"))
const flipped = withReadableLayer(spec.documents)
const json = (docs: readonly { path: string; content: string }[], path: string) => JSON.parse(docs.find((d) => d.path === path)!.content) as Obj
const binding = json(flipped, "bindings/code/website.json")
const sheet = governedStylesheet(binding, flipped)
const declared = (name: string) => new RegExp(`\\n\\s*${name}: ([^;]+);`).exec(sheet.css)?.[1]
const LIGHT = { "sg.config.axis.color-mode": "sg.config.color-mode.light" }

describe("the readable layer for the canonical choice", () => {
  it("keeps every token's value in light and dark, and the specification valid", () => {
    const before = canonicalResolvers(modelOf(spec.documents))
    const after = canonicalResolvers(modelOf(flipped))
    const ids = [...modelOf(spec.documents).tokens.keys()]
    expect(ids.length).toBeGreaterThan(2700)
    for (const mode of ["light", "dark"] as const)
      for (const id of ids) {
        const value = (r: ReturnType<typeof canonicalResolvers>) => (serializeResolved(r[mode]!.resolve(id) as never) as Obj).value
        expect([id, value(after)]).toEqual([id, value(before)])
      }
    expect(runValidation([...flipped]).report.diagnostics.filter((d) => d.severity === "error")).toEqual([])
  })

  it("links readable tokens to readable tokens, and shadcn's tokens follow them", () => {
    const component = new Map((json(flipped, "contracts/tokens/sg-component.json").tokens as Obj[]).map((t) => [t.id, t]))
    expect(component.get("sg.token.sg-component.button.default.background")!.value).toEqual({ alias: "sg.token.sg-semantic.color.action.primary" })
    const style = (json(flipped, "contracts/tokens/style.json").tokens as Obj[]).find((t) => t.id === "sg.token.component.button.default.bg")!
    expect(style.values.find((v: Obj) => v.select["sg.config.axis.style"] === "sg.config.style.nova").value).toEqual({ alias: "sg.token.sg-component.button.default.background" })
    expect(() => withReadableLayer(flipped)).toThrow(/already flipped/)
  })

  it("generates a stylesheet in parity where shadcn's variables point at the readable ones", () => {
    expect(sheet.skipped).toEqual([])
    expect(declared("--button-default-bg")).toBe("var(--sg-button-default-background)")
    expect(declared("--sg-button-default-background")).toBe("var(--sg-color-action-primary)")
    expect(declared("--primary")).toBe("var(--sg-color-action-primary)")
    expect(declared("--sg-color-action-primary")).toMatch(/^oklch\(/)
    const all = new Set((binding.tokens as Obj[]).map((m) => m.token as string))
    expect(verifyCss(sheet.css, binding, flipped, all)).toEqual([])
  })

  it("carries a code change to a readable token into readable declarations only", () => {
    const sets = tokenSetsOf(flipped)
    const semantic = new Map((json(flipped, "contracts/tokens/sg-semantic.json").tokens as Obj[]).map((t) => [t.id, t]))
    // Re-point the primary action, in light, at what the danger colour follows.
    const danger = (semantic.get("sg.token.sg-semantic.color.feedback.danger")!.values as Obj[]).find((v) => v.select["sg.config.axis.color-mode"] === LIGHT["sg.config.axis.color-mode"])!.value.alias
    const p = proposeFromCode({ tokenSets: sets, requests: [{ token: "sg.token.sg-semantic.color.action.primary", select: LIGHT, alias: danger }], commit: "0".repeat(40), author: "test" })
    if (!p.ok) throw new Error(p.errors.join("\n"))
    const r = reviewProposal(flipped, p.proposal)
    expect([r.ok, r.validation]).toEqual([true, []])
    const out = writeGovernedCss(sheet.css, binding, flipped, r.applied!)
    expect(out.surfaced).toEqual([])
    // Its own declaration, and readable values computed from it (a hover mix); shadcn's follow without an edit.
    expect(out.edits.map((e) => e.name)).toContain("--sg-color-action-primary")
    for (const e of out.edits) expect([e.selector, e.name.startsWith("--sg-")]).toEqual([":root", true])
    const all = new Set((binding.tokens as Obj[]).map((m) => m.token as string))
    expect(verifyCss(out.css, binding, r.applied!, all)).toEqual([])
  })

  it("generates a generated stylesheet again after a change, exactly as init, check and propose expect it", () => {
    // Neutrals with a bit of blue: values mixed from them (a hover) were written in another rounding than the generator's.
    const L: Record<string, number> = { "50": 0.985, "100": 0.97, "200": 0.922, "300": 0.87, "400": 0.708, "500": 0.556, "600": 0.439, "700": 0.371, "800": 0.269, "900": 0.205, "950": 0.145 }
    const requests = Object.entries(L).map(([k, l]) => ({ token: `sg.token.base.color.neutral.${k}`, value: `oklch(${l} 0.003 247.8)` }))
    const p = proposeFromCode({ tokenSets: tokenSetsOf(flipped), requests, commit: "0".repeat(40), author: "test", connected: connectedTokens(flipped) })
    if (!p.ok) throw new Error(p.errors.join("\n"))
    const r = reviewProposal(flipped, p.proposal)
    const out = stylesheetAfter(sheet.css, binding, flipped, r.applied!)
    expect(out.surfaced).toEqual([])
    expect(out.css).toBe(governedStylesheet(binding, r.applied!).css)
    expect(out.edits.map((e) => e.name)).toContain("--sg-button-secondary-background-hover")
    // A stylesheet Shadgentic didn't generate is still edited declaration by declaration.
    const own = `/* ours */\n${sheet.css}`
    expect(stylesheetAfter(own, binding, flipped, r.applied!).css).toBe(`/* ours */\n${writeGovernedCss(sheet.css, binding, flipped, r.applied!).css}`)
    // So is one with a hand edit out of parity, which generating it again would lose.
    const edited = sheet.css.replace(/(--sg-card-ring: )[^;]+;/, "$1#ff0000;")
    expect(stylesheetAfter(edited, binding, flipped, r.applied!).css).toContain("--sg-card-ring: #ff0000;")
  })

  it("gives a value that now differs in dark its own .dark declaration", () => {
    // The dialog overlay, one value in both modes, follows the page background at 80%, which differs in dark.
    const p = proposeFromCode({ tokenSets: tokenSetsOf(flipped), requests: [{ token: "sg.token.sg-component.dialog.overlay.color", alias: "sg.token.semantic.alpha.background.80" }], commit: "0".repeat(40), author: "test", connected: connectedTokens(flipped) })
    if (!p.ok) throw new Error(p.errors.join("\n"))
    const r = reviewProposal(flipped, p.proposal)
    const all = new Set((binding.tokens as Obj[]).map((m) => m.token as string))
    // Generated again, and written declaration by declaration into a stylesheet with lines of its own: .dark gains the declaration.
    for (const css of [sheet.css, `/* ours */\n${sheet.css}`]) {
      const out = stylesheetAfter(css, binding, flipped, r.applied!)
      expect(out.surfaced).toEqual([])
      expect(out.edits.filter((e) => e.name === "--sg-dialog-overlay-color").map((e) => e.selector).sort()).toEqual([".dark", ":root"])
      expect(verifyCss(out.css, binding, r.applied!, all)).toEqual([])
    }
    const written = writeGovernedCss(sheet.css, binding, flipped, r.applied!)
    expect(written.edits.find((e) => e.selector === ".dark" && e.name === "--sg-dialog-overlay-color")).toMatchObject({ before: "" })
    // In Figma the Components collection has one column: the variable follows the Mode variable, which differs in dark.
    const types = new Map(tokenSetsOf(flipped).flatMap((f) => (JSON.parse(f.content).tokens as Obj[]).map((t) => [t.id as string, t.type as string])))
    expect(figmaUpdates(p.proposal, figmaBinding, file.collections, types)).toEqual({
      updates: [{ token: "sg.token.sg-component.dialog.overlay.color", collection: "Shadgentic – Components", name: "dialog/overlay/color", mode: "Value", value: { alias: { collection: "Mode", name: "alpha/background/80" } } }],
      surfaced: [],
    })
  })

  it("lets a component follow a step of Tailwind's own scale (rounded-full, a palette colour), and its declaration follows that step's variable", () => {
    const p = proposeFromCode({
      tokenSets: tokenSetsOf(flipped),
      requests: [
        { token: "sg.token.sg-component.button.radius", alias: "sg.token.base.radius.full" },
        { token: "sg.token.sg-component.button.default.background", alias: "sg.token.base.color.blue.600" },
      ],
      commit: "0".repeat(40),
      author: "test",
      connected: connectedTokens(flipped),
    })
    if (!p.ok) throw new Error(p.errors.join("\n"))
    const r = reviewProposal(flipped, p.proposal)
    expect([r.ok, r.validation]).toEqual([true, []])
    const out = writeGovernedCss(sheet.css, binding, flipped, r.applied!)
    expect(out.surfaced).toEqual([])
    expect(out.edits.map((e) => [e.name, e.after])).toEqual(
      expect.arrayContaining([
        ["--sg-button-radius", "var(--base-radius-full)"],
        ["--sg-button-default-background", "var(--base-color-blue-600)"],
      ]),
    )
    const all = new Set((binding.tokens as Obj[]).map((m) => m.token as string))
    expect(verifyCss(out.css, binding, r.applied!, all)).toEqual([])
    // In Figma, the readable variables follow the primitives.
    const types = new Map(tokenSetsOf(flipped).flatMap((f) => (JSON.parse(f.content).tokens as Obj[]).map((t) => [t.id as string, t.type as string])))
    expect(figmaUpdates(p.proposal, json(flipped, "bindings/figma/shadgentic-library.json"), file.collections, types)).toEqual({
      updates: [
        { token: "sg.token.sg-component.button.radius", collection: "Shadgentic – Components", name: "button/radius", mode: "Value", value: { alias: { collection: "Primitives", name: "radius/full" } } },
        { token: "sg.token.sg-component.button.default.background", collection: "Shadgentic – Components", name: "button/default/background", mode: "Value", value: { alias: { collection: "Primitives", name: "color/blue/600" } } },
      ],
      surfaced: [],
    })
  })

  const figmaBinding = json(flipped, "bindings/figma/shadgentic-library.json")
  const file = readableSnapshot(spec.baselineSnapshot, flipped)
  const detect = (snapshot: typeof file, documents = flipped) =>
    detectFigmaChanges({ snapshot, baseline: file, binding: json(documents, "bindings/figma/shadgentic-library.json"), tokenSets: tokenSetsOf(documents), commit: "0".repeat(40), file: "canonical", connected: connectedTokens(documents) })
  const at = (snapshot: typeof file, collection: string, name: string) => snapshot.variables.find((v) => v.collection === collection && v.name === name)!

  it("records the company file: one column per collection, the readable collections, shadcn's variables pointing at them", () => {
    expect(file.collections.find((c) => c.name === "Style")!.modes).toEqual(["Nova"])
    expect(file.collections.find((c) => c.name === "Mode")!.modes).toEqual(["Light", "Dark"])
    expect(at(file, "Style", "button/default/bg").values).toEqual({ Nova: { alias: { collection: "Shadgentic – Components", name: "button/default/background" } } })
    expect(at(file, "Shadgentic – Components", "button/default/background").values).toEqual({ Value: { alias: { collection: "Mode", name: "color/action/primary" } } })
    expect(Object.keys(at(file, "Mode", "color/action/primary").values)).toEqual(["Light", "Dark"])
    expect(at(file, "Mode", "primary").values.Light).toEqual({ alias: { collection: "Mode", name: "color/action/primary" } })
    const p = detect(file)
    expect([p.changes, p.surfaced]).toEqual([[], []])
  })

  it("keeps semantic colours in Mode, so its one Light/Dark switch changes them", () => {
    expect(file.collections.map((c) => c.name).filter((n) => n.startsWith("Shadgentic"))).toEqual(["Shadgentic – Components"])
    expect(at(file, "Mode", "background").values).toEqual({ Light: { alias: { collection: "Mode", name: "color/surface/page" } }, Dark: { alias: { collection: "Mode", name: "color/surface/page" } } })
    expect(at(file, "Mode", "color/surface/page").values.Light).not.toEqual(at(file, "Mode", "color/surface/page").values.Dark)
  })

  it("writes a readable colour before shadcn's colour points at it, so Figma never sees a loop", () => {
    // In a copy of the library the readable colour follows shadcn's; the company file flips that.
    const copy = JSON.parse(JSON.stringify(file)) as typeof file
    const loop = { alias: { collection: "Mode", name: "background" } }
    at(copy, "Mode", "color/surface/page").values = { Light: loop, Dark: loop }
    at(copy, "Mode", "background").values = { Light: { color: { components: [1, 1, 1], alpha: 1 } }, Dark: { color: { components: [0, 0, 0], alpha: 1 } } }
    const { updates } = catchUp(copy, file)
    const first = (name: string) => updates.findIndex((u) => u.collection === "Mode" && u.name === name)
    expect(first("color/surface/page")).toBeGreaterThanOrEqual(0)
    expect(first("color/surface/page")).toBeLessThan(first("background"))
  })

  it("removes the Semantic collection a 1.5 copy has, and leaves empty label collections alone", () => {
    const extra = (name: string, modes: string[]) => ({ ...file.collections[0]!, name, modes, defaultMode: modes[0] })
    const copy = { ...file, collections: [...file.collections, extra("Shadgentic – Semantic", ["Light", "Dark"]), extra("——— Raw values ———", ["—"])] }
    expect(setUp(copy, file)).toEqual({ collections: [], removeModes: [], removeCollections: ["Shadgentic – Semantic"] })
    expect(setUp(file, file)).toEqual({ collections: [], removeModes: [], removeCollections: [] })
    expect(readiness(copy, file)).toEqual([])
    expect(catchUp(copy, file)).toEqual({ create: [], updates: [], remove: [] })
    const p = detect(copy)
    expect([p.changes, p.surfaced]).toEqual([[], []])
  })

  it("carries a Figma change to a readable variable into the readable token, and a code change back to Figma", () => {
    const danger = at(file, "Mode", "color/feedback/danger").values.Light!
    const changed = JSON.parse(JSON.stringify(file)) as typeof file
    at(changed, "Mode", "color/action/primary").values.Light = danger
    const p = detect(changed)
    expect(p.surfaced).toEqual([])
    expect(p.changes.map((c) => [c.token, c.select])).toEqual([["sg.token.sg-semantic.color.action.primary", LIGHT]])
    const r = reviewProposal(flipped, p)
    expect([r.ok, r.validation]).toEqual([true, []])
    // The same change made in code is written to the same Figma variable.
    const types = new Map(tokenSetsOf(flipped).flatMap((f) => (JSON.parse(f.content).tokens as Obj[]).map((t) => [t.id as string, t.type as string])))
    const back = figmaUpdates(p, figmaBinding, file.collections, types)
    expect(back).toEqual({ updates: [{ token: "sg.token.sg-semantic.color.action.primary", collection: "Mode", name: "color/action/primary", mode: "Light", value: danger }], surfaced: [] })
  })

  it("re-points a component's variable at another readable token, and its declaration follows the new variable", () => {
    // A designer makes the Alert description follow the default text colour instead of the muted one.
    const changed = JSON.parse(JSON.stringify(file)) as typeof file
    const description = at(changed, "Shadgentic – Components", "alert/description/color")
    expect(description.values.Value).toEqual({ alias: { collection: "Mode", name: "color/text/muted" } })
    description.values.Value = { alias: { collection: "Mode", name: "color/text/default" } }
    const p = detect(changed)
    expect([p.surfaced, p.changes.length]).toEqual([[], 1])
    const r = reviewProposal(flipped, p)
    expect([r.ok, r.validation]).toEqual([true, []])
    const before = declared("--sg-alert-description-color")
    expect(before).toBe("var(--sg-color-text-muted)")
    const out = writeGovernedCss(sheet.css, binding, flipped, r.applied!)
    expect(out.surfaced).toEqual([])
    expect(out.edits.map((e) => [e.selector, e.name, e.before, e.after])).toEqual([":root", ".dark"].map((block) => [block, "--sg-alert-description-color", before, "var(--sg-color-text-default)"]))
    const all = new Set((binding.tokens as Obj[]).map((m) => m.token as string))
    expect(verifyCss(out.css, binding, r.applied!, all)).toEqual([])
  })
})

