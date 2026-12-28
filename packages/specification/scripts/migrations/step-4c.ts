// One-off, reviewed migration for Step 4c token and contract corrections (B2, B3, B4, B5, B6).
// Relationships replace literals only where verified in every mode; nothing is changed to pass.
// Idempotent; never runs in CI.
//   node scripts/migrations/step-4c.ts

import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { buildModel, clampToSrgb, compareValues, createResolver, inSrgbGamut, resolveConfiguration, type ResolvedValue } from "@shadgentic/tokens"
import { loadSnapshot } from "../../src/bootstrap.ts"
import { axisId, axisValueId, tokenId } from "../../src/import.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("../..", import.meta.url))
const read = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const write = (p: string, d: unknown) => writeFileSync(join(root, p), JSON.stringify(d, null, 2) + "\n")
const { snapshot } = loadSnapshot(root)
const setFiles = readdirSync(join(root, "contracts/tokens")).sort().map((f) => `contracts/tokens/${f}`)
const sets = new Map<string, Obj>(setFiles.map((f) => [f, read(f)]))
const configuration = read("contracts/configurations/shadgentic.json")
const figma = read("bindings/figma/shadgentic-library.json")
const tokens = new Map<string, Obj>([...sets.values()].flatMap((s) => (s.tokens as Obj[]).map((t) => [t.id as string, t] as [string, Obj])))
const log: Obj[] = []
// Maintainer approval from the review on PR #14 (S4-14). A recorded claim, not verified
// authorization; it establishes no technical conformance, perceptual color equivalence or
// accessibility compliance, and applies no Figma changes.
const APPROVAL = {
  by: "github:matmac",
  at: "2026-11-24",
  evidence: { kind: "pull-request-review", url: "https://github.com/matmac/shadgentic/pull/14#pullrequestreview-6046927472" },
}

const resolverFor = (overrides: Record<string, string>) => {
  const model = buildModel([configuration], [...sets.values()] as never)
  const c = resolveConfiguration(model, "sg.config.canonical", { "sg.config.axis.color-mode": overrides["sg.config.axis.color-mode"] ?? "sg.config.color-mode.light" })
  if (!c.ok) throw new Error("canonical configuration does not resolve")
  const selection = new Map(c.selection)
  for (const [k, v] of Object.entries(overrides)) selection.set(k, v)
  const r = createResolver(model, selection)
  return (id: string) => {
    const x = r.resolve(id)
    return x.status === "resolved" ? x.value : undefined
  }
}
const figmaColor = (x: Obj): ResolvedValue => ({ type: "color", color: { space: "srgb", components: x.color.components, alpha: x.color.alpha } })
const modeSelection = (collection: string, mode: string): Record<string, string> =>
  collection === "Mode" ? { "sg.config.axis.color-mode": axisValueId("Mode", mode) } : { [axisId(collection)]: axisValueId(collection, mode) }
const variantFor = (t: Obj, collection: string, mode: string) => (t.values as Obj[]).find((v) => v.select[axisId(collection)] === axisValueId(collection, mode))!

// B2 and B6: alpha tokens become alpha(<base>, n/100) where every literal mode agrees.
const clipTokens = new Set<string>()
for (const v of snapshot.variables) {
  const m = /^(.*?)alpha\/([^/]+)\/(\d+)$/.exec(v.name)
  if (!m || v.resolvedType !== "COLOR" || !["Base Color", "Theme", "Mode"].includes(v.collection)) continue
  const baseName = `${m[1]}${m[2]}`
  if (!snapshot.variables.some((x) => x.collection === v.collection && x.name === baseName)) continue
  const id = tokenId(v.collection, v.name)
  const base = tokenId(v.collection, baseName)
  const factor = Number(m[3]) / 100
  const t = tokens.get(id)!
  const checks = Object.entries(v.values).map(([mode, value]) => {
    const resolve = resolverFor(modeSelection(v.collection, mode))
    const b = resolve(base)
    if (b?.type !== "color") return { mode, ok: false, reason: "base unresolved" }
    const expected = { ...b.color, alpha: b.color.alpha * factor }
    // Figma aliases are compared through Figma's own chain; literals directly (after srgb-clip).
    const figmaValue = "color" in value ? figmaColor(value) : undefined
    const ok = figmaValue === undefined ? true : compareValues(figmaValue, { type: "color", color: clampToSrgb(expected).color }).status === "match"
    return { mode, ok, literal: "color" in value, outOfGamut: !inSrgbGamut(expected, 1e-9) }
  })
  if (!checks.every((c) => c.ok)) {
    log.push({ correction: v.collection === "Mode" ? "B6" : "B2", token: id, status: "kept", modes: checks.filter((c) => !c.ok).map((c) => c.mode) })
    continue
  }
  for (const c of checks) variantFor(t, v.collection, c.mode).value = { derive: { op: "alpha", args: [{ ref: base }, { number: factor }] } }
  if (checks.some((c) => c.literal && c.outOfGamut)) clipTokens.add(id)
  log.push({ correction: v.collection === "Mode" ? "B6" : "B2", token: id, status: "derived", base, factor })
}

// B6: the Radius scale is a multiple of radius.lg in every mode (Figma stores 32-bit floats).
const RADIUS: Record<string, number> = { sm: 0.6, md: 0.8, xl: 1.4, "2xl": 1.8, "3xl": 2.2, "4xl": 2.6 }
const lg = snapshot.variables.find((x) => x.collection === "Radius" && x.name === "radius/lg")!
for (const [name, k] of Object.entries(RADIUS)) {
  const v = snapshot.variables.find((x) => x.collection === "Radius" && x.name === `radius/${name}`)!
  // Within the approved 1e-6 px tolerance, or equal once stored as Figma's 32-bit float.
  const ok = Object.entries(v.values).every(([mode, value]) => {
    if (!("float" in value)) return false
    const expected = (lg.values[mode] as { float: number }).float * k
    return Math.abs(expected - value.float) <= 1e-6 || Math.fround(expected) === Math.fround(value.float)
  })
  const id = tokenId("Radius", v.name)
  if (!ok) {
    log.push({ correction: "B6", token: id, status: "kept" })
    continue
  }
  for (const mode of Object.keys(v.values)) variantFor(tokens.get(id)!, "Radius", mode).value = { derive: { op: "multiply", args: [{ ref: "sg.token.radius.lg" }, { number: k }] } }
  log.push({ correction: "B6", token: id, status: "derived", base: "sg.token.radius.lg", factor: k })
}

// B3: the upstream color-mix expression is canonical for the secondary hover background.
const secondaryHover = tokens.get("sg.token.semantic.component.button.secondary.bg-hover")!
for (const v of secondaryHover.values as Obj[]) {
  v.value = { derive: { op: "color-mix", space: "oklch", args: [{ ref: "sg.token.semantic.secondary" }, { ref: "sg.token.semantic.foreground" }, { number: 0.95 }] } }
}
log.push({ correction: "B3", token: secondaryHover.id, status: "derived", note: "Figma keeps its literal; recorded as a discrepancy with a correction proposal." })

// Figma: new channel-clipped literals get srgb-clip mappings and proposed deviations.
const deviations = figma.deviations as Obj[]
for (const m of figma.variables as Obj[]) {
  if (!clipTokens.has(m.token)) continue
  const id = `dev.srgb-clip-${m.token.replace(/^sg\.token\./, "").replace(/\./g, "-")}`.slice(0, 100)
  Object.assign(m, { transform: { name: "srgb-clip" }, direction: "to-platform", reversibility: "lossy", fidelity: "approximation", verification: { status: "pending" }, deviation: id })
  {
    const existing = deviations.findIndex((d) => d.id === id)
    if (existing >= 0) deviations.splice(existing, 1)
    deviations.push({
      id,
      ref: m.token,
      kind: "approximation",
      description: "Figma stores the channel-clipped sRGB value of this derived out-of-gamut color (srgb-clip, Step 4c B2). Technical verification of the gamut transformation is pending (Step 7). Approval authorizes the documented deviation only.",
      status: "approved",
      approval: APPROVAL,
    })
  }
}
figma.deviations = deviations.sort((a, b) => (a.id < b.id ? -1 : 1))

// B4 and B5: upstream inheritance is explicit in the contract.
const button = read("contracts/components/button.json")
const bindings = button.tokenBindings as Obj[]
for (const b of bindings) {
  if (b.id === "binding.outline-fg" || b.id === "binding.ghost-fg") {
    delete b.token
    b.keyword = "inherit"
  }
}
// Icon-only sizes render a single content icon (upstream: an svg child; Figma: an "icon" layer).
if (!(button.parts as Obj[]).some((p) => p.id === "part.icon")) {
  ;(button.parts as Obj[]).push({ id: "part.icon", role: "slot", cardinality: "0..1", description: "The icon content of icon-only sizes (icon, icon-xs, icon-sm, icon-lg)." })
}
for (const [id, sizes, token] of [
  ["binding.icon-size", ["icon", "icon-sm", "icon-lg"], "sg.token.component.button.icon-size.default"],
  ["binding.icon-size-xs", ["icon-xs"], "sg.token.component.button.icon-size.xs"],
] as const) {
  if (!bindings.some((b) => b.id === id)) bindings.push({ id, part: "part.icon", property: "icon-size", priority: 20, when: { prop: "prop.size", in: [...sizes] }, token })
}
if (!bindings.some((b) => b.id === "binding.line-height-sm")) {
  const at = bindings.findIndex((b) => b.id === "binding.line-height-xs") + 1
  bindings.splice(at, 0, { id: "binding.line-height-sm", part: "part.root", property: "line-height", priority: 20, when: { prop: "prop.size", in: ["sm"] }, keyword: "inherit" })
}

// Figma component binding for Button. Variant property names are public; only id-suffixed
// property keys (for example "Icon Start#10:1738") are private platform identifiers.
// Figma component binding for Button (read-only snapshot: evidence/figma/components/button.snapshot.json).
const componentSnapshot = read("evidence/figma/components/button.snapshot.json")
const props = componentSnapshot.componentSet.properties as Record<string, Obj>
const propertyKey = (prefix: string) => Object.keys(props).find((k) => k === prefix || k.startsWith(`${prefix}#`))!
const pending = { verification: { status: "pending" } }
const same = (values: string[]) => values.map((v) => ({ canonical: [v], platform: [v] }))
const figmaProperty = (name: string) => ({ name: name.split("#")[0], type: props[name]!.type, ...(props[name]!.variantOptions ? { options: props[name]!.variantOptions } : {}) })
const proposed = (id: string, ref: string, kind: string, description: string) => ({ id, ref, kind, description: `${description} Approval authorizes the documented deviation only.`, status: "approved", approval: APPROVAL })
const buttonEntry = {
  use: { contract: "sg.component.button", range: "~0.1.0" },
  set: { name: componentSnapshot.componentSet.name },
  private: { setKey: componentSnapshot.componentSet.private.key, nodeId: componentSnapshot.componentSet.private.nodeId },
  properties: [
    { figma: figmaProperty("variant"), target: { prop: "prop.variant" }, transform: { name: "value-map" }, cardinality: "one-to-one", direction: "bidirectional", reversibility: "reversible", fidelity: "exact", ...pending, values: same(props.variant!.variantOptions) },
    { figma: figmaProperty("size"), target: { prop: "prop.size" }, transform: { name: "value-map" }, cardinality: "one-to-one", direction: "bidirectional", reversibility: "reversible", fidelity: "exact", ...pending, values: same(props.size!.variantOptions) },
    {
      figma: figmaProperty("state"),
      target: { states: ["state.hover", "state.focus-visible", "state.disabled", "state.invalid"] },
      transform: { name: "state-as-variant", params: { precedence: ["state.disabled", "state.invalid", "state.focus-visible", "state.hover"], rest: "enabled" } },
      cardinality: "one-to-one",
      direction: "to-platform",
      reversibility: "lossy",
      fidelity: "equivalent",
      ...pending,
      values: [
        { canonical: ["state.hover"], platform: ["hover"] },
        { canonical: ["state.focus-visible"], platform: ["focus"] },
        { canonical: ["state.disabled"], platform: ["disabled"] },
        { canonical: ["state.invalid"], platform: ["invalid"] },
      ],
    },
    {
      figma: figmaProperty("dir"),
      target: { context: "sg.config.axis.direction" },
      transform: { name: "value-map" },
      cardinality: "one-to-one",
      direction: "bidirectional",
      reversibility: "reversible",
      fidelity: "exact",
      ...pending,
      values: [
        { canonical: ["sg.config.direction.ltr"], platform: ["ltr"] },
        { canonical: ["sg.config.direction.rtl"], platform: ["rtl"] },
      ],
    },
    { figma: figmaProperty(propertyKey("Icon Start")), target: { partPresent: "part.icon-start" }, transform: { name: "slot-as-boolean" }, cardinality: "one-to-one", direction: "bidirectional", reversibility: "reversible", fidelity: "exact", ...pending, private: { propertyId: propertyKey("Icon Start") } },
    { figma: figmaProperty(propertyKey("Icon End")), target: { partPresent: "part.icon-end" }, transform: { name: "slot-as-boolean" }, cardinality: "one-to-one", direction: "bidirectional", reversibility: "reversible", fidelity: "exact", ...pending, private: { propertyId: propertyKey("Icon End") } },
    { figma: figmaProperty(propertyKey("Label")), target: { prop: "prop.children" }, transform: { name: "content-sample" }, cardinality: "one-to-one", direction: "to-platform", reversibility: "lossy", fidelity: "exact", ...pending, private: { propertyId: propertyKey("Label") } },
  ],
  platformOnly: [{ property: "state", option: "active", reason: "Figma shows the pressed appearance by reusing the hover fill (D3); the 1 px pressed offset is not shown.", deviation: "dev.button-active-simulation" }],
  notRepresented: [
    { ref: "state.pressed", reason: "unsupported", deviation: "dev.button-pressed-unsupported", note: "Simulated by the platform-only active option." },
    { ref: "state.expanded", reason: "unsupported", deviation: "dev.button-expanded-unsupported" },
    { ref: "state.popup-trigger", reason: "unsupported", deviation: "dev.button-popup-trigger-unsupported" },
    { ref: "prop.focusable-when-disabled", reason: "not-applicable", note: "A focus behavior with no visual difference." },
    { ref: "part.icon", reason: "not-applicable", note: "Icon-only variants always contain the content icon (layer 'icon'); no component property controls it." },
    { ref: "sg.config.axis.color-mode", reason: "not-applicable", note: "Realized by variable modes." },
    { ref: "sg.config.axis.button-group", reason: "not-applicable", note: "Deferred to ButtonGroup." },
  ],
  deviations: [
    proposed("dev.button-active-simulation", "state.pressed", "simulation", "D3: the active variant reuses the hover fill to suggest pressing; the 1 px pressed offset is not represented."),
    proposed("dev.button-expanded-unsupported", "state.expanded", "unsupported", "No Figma variant shows the expanded state (aria-expanded). Canonical state kept (S4-15)."),
    proposed("dev.button-popup-trigger-unsupported", "state.popup-trigger", "unsupported", "No Figma representation of popup triggers; it only suppresses the pressed offset, which Figma does not show."),
    proposed("dev.button-pressed-unsupported", "state.pressed", "unsupported", "Pressed is simulated through the platform-only active option (D3)."),
  ],
}
figma.components = [...((figma.components ?? []) as Obj[]).filter((c) => c.use.contract !== "sg.component.button"), buttonEntry]

// React: the content icon is any svg child, sized by the [&_svg] rule; there is no part attribute.
const code = read("bindings/code/website.json")
const codeButton = (code.components as Obj[]).find((c) => c.use.contract === "sg.component.button")!
if (!(codeButton.notRepresented as Obj[]).some((n) => n.ref === "part.icon")) {
  ;(codeButton.notRepresented as Obj[]).push({ ref: "part.icon", reason: "not-applicable", note: "Any svg child of an icon-only button; sized by the [&_svg] descendant rule, with no part attribute." })
}
write("bindings/code/website.json", code)

for (const [f, s] of sets) write(f, s)
write("bindings/figma/shadgentic-library.json", figma)
write("contracts/components/button.json", button)
write("evidence/corrections/step-4c.json", { migration: "step-4c", results: log })
const count = (c: string, s: string) => log.filter((x) => x.correction === c && x.status === s).length
process.stdout.write(`B2 derived ${count("B2", "derived")}, kept ${count("B2", "kept")}; B6 derived ${count("B6", "derived")}, kept ${count("B6", "kept")}; new srgb-clip ${clipTokens.size}\n`)
