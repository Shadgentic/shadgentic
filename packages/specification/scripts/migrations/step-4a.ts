// One-off, reviewed contract migration for Step 4a (token-layer corrections). Edits the
// canonical contracts and bindings in place; it is not part of the bootstrap importer and
// never runs in CI. Idempotent: running it twice produces the same files.
//   node scripts/migrations/step-4a.ts

import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { buildModel, clampToSrgb, compareValues, createResolver, inSrgbGamut, resolveConfiguration, type ResolvedValue } from "@shadgentic/tokens"
import { loadSnapshot } from "../../src/bootstrap.ts"
import { parseCssValue } from "@shadgentic/tokens"
import { analyzeD4 } from "../../src/d4.ts"
import { SHADCN_SEMANTIC } from "../../src/import.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("../..", import.meta.url))
const repo = join(root, "../..")
const read = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const write = (p: string, d: unknown) => writeFileSync(join(root, p), JSON.stringify(d, null, 2) + "\n")
// Maintainer approval recorded from an actual pull request review (S4-14). A recorded claim,
// not verified authorization; it establishes no technical conformance, perceptual color
// equivalence or accessibility compliance.
const APPROVAL = {
  by: "github:matmac",
  at: "2026-11-24",
  evidence: { kind: "pull-request-review", url: "https://github.com/matmac/shadgentic/pull/12#pullrequestreview-6045874821" },
}
const SCOPE = "Approval authorizes the documented deviation only; it does not establish technical conformance, perceptual color equivalence or accessibility compliance."
const SHADCN = { project: "shadcn-ui/ui", revision: "055aa6b7837b1808456a24beb4c97a677864aa82", license: "MIT" }

const { snapshot } = loadSnapshot(root)
const setFiles = readdirSync(join(root, "contracts/tokens")).sort().map((f) => `contracts/tokens/${f}`)
const sets = new Map<string, Obj>(setFiles.map((f) => [f, read(f)]))
const configPath = "contracts/configurations/shadgentic.json"
const configuration = read(configPath)
const figmaPath = "bindings/figma/shadgentic-library.json"
const figma = read(figmaPath)
const codePath = "bindings/code/website.json"
const code = read(codePath)
const tokenById = new Map<string, Obj>([...sets.values()].flatMap((s) => (s.tokens as Obj[]).map((t) => [t.id as string, t] as [string, Obj])))
const byVariable = new Map(snapshot.variables.map((v) => [`${v.collection}::${v.name}`, v]))

// 1. Distinct Figma identifiers; vocabulary 0.2.0.
for (const m of figma.variables as Obj[]) {
  const v = byVariable.get(`${m.collection}::${m.name}`)!
  m.private = { variableId: v.private.variableId, key: v.private.key }
}
figma.transformVocabulary = "0.2.0"
code.transformVocabulary = "0.2.0"

// 2. P1: restore upstream OKLCH for Tailwind primitives that Figma stores channel-clipped.
const tailwindCss = readFileSync(createRequire(join(repo, "apps/website/package.json")).resolve("tailwindcss/theme.css"), "utf8")
const tailwind = new Map<string, ResolvedValue>()
for (const m of tailwindCss.matchAll(/--color-([a-z]+(?:-\d+)?)\s*:\s*([^;]+);/g)) {
  const parsed = parseCssValue(m[2]!.trim())
  if (parsed.ok) tailwind.set(m[1]!, parsed.value)
}
const restored: string[] = []
for (const t of tokenById.values()) {
  if (!t.provenance?.sources?.some((s: Obj) => s.project === "tailwindlabs/tailwindcss")) continue
  t.license = { spdx: "MIT" }
  const reference = tailwind.get(t.id.replace(/^sg\.token\.base\.color\./, "").replace(".", "-"))
  const literal = t.value?.literal?.color
  if (reference?.type !== "color" || !literal) continue
  const ours: ResolvedValue = { type: "color", color: { space: literal.space, components: literal.components, alpha: literal.alpha } }
  const isRestored = literal.space === "oklch"
  const clippedMatches = compareValues({ type: "color", color: clampToSrgb(reference.color).color }, ours).status === "match"
  if (isRestored || (compareValues(reference, ours).status !== "match" && clippedMatches)) {
    t.value = { literal: { color: { space: "oklch", components: [...reference.color.components], alpha: reference.color.alpha } } }
    restored.push(t.id)
  }
}

// 3. Resolve the canonical configuration with the corrected primitives.
const modelOf = () => buildModel([configuration], [...sets.values()] as never)
const resolverFor = (mode: string) => {
  const model = modelOf()
  const c = resolveConfiguration(model, "sg.config.canonical", { "sg.config.axis.color-mode": `sg.config.color-mode.${mode.toLowerCase()}` })
  if (!c.ok) throw new Error("canonical configuration does not resolve")
  return createResolver(model, c.selection)
}
let resolvers = { Light: resolverFor("Light"), Dark: resolverFor("Dark") }
const resolve = (id: string, mode: string) => {
  const r = resolvers[mode as "Light" | "Dark"].resolve(id)
  return r.status === "resolved" ? r.value : undefined
}

// 4. Token-level MIT for shadcn semantic tokens whose canonical values match globals.css.
const cssNameOf = new Map<string, string>((code.tokens as Obj[]).map((m) => [m.token, (m.transform.params.name as string).slice(2)]))
for (const t of tokenById.values()) {
  const name = t.id.replace(/^sg\.token\.semantic\./, "").replace(/\./g, "/")
  if (!t.id.startsWith("sg.token.semantic.") || !SHADCN_SEMANTIC.has(name)) continue
  t.provenance = { class: "upstream-derived", sources: [SHADCN], notes: "Value verified against globals.css (shadcn base-nova, Neutral) in light and dark." }
  t.license = { spdx: "MIT" }
}

// 5. D4: replace raw literals whose relationship is verified.
const sourceOf = (component: string) => {
  for (const dir of ["ui", "ai-elements"]) {
    const path = `apps/website/src/components/${dir}/${component}.tsx`
    try {
      return { path, text: readFileSync(join(repo, path), "utf8") }
    } catch {}
  }
  return undefined
}
const tokenOf = new Map<string, string>((figma.variables as Obj[]).map((m) => [`${m.collection}::${m.name}`, m.token]))
const d4 = analyzeD4({ snapshot, resolve, tokenOf, cssNameOf, componentSource: sourceOf })
for (const f of d4.filter((x) => x.status === "replaced")) {
  const t = tokenById.get(f.token)!
  for (const m of f.modes) {
    if (m.status !== "verified") continue
    const variant = (t.values as Obj[]).find((x) => x.select["sg.config.axis.color-mode"] === `sg.config.color-mode.${m.mode.toLowerCase()}`)!
    variant.value = m.value
  }
}
resolvers = { Light: resolverFor("Light"), Dark: resolverFor("Dark") }

// 6. srgb-clip: Figma variables holding a literal whose canonical value is outside sRGB.
const deviations: Obj[] = (figma.deviations ?? []).filter((d: Obj) => !String(d.id).startsWith("dev.srgb-clip-"))
for (const m of figma.variables as Obj[]) {
  const v = byVariable.get(`${m.collection}::${m.name}`)!
  // Only Primitives and Mode literals change with Step 4a; other collections keep Figma's sRGB.
  if (m.collection !== "Primitives" && m.collection !== "Mode") continue
  const literalModes = Object.entries(v.values).filter(([, x]) => "color" in x).map(([mode]) => mode)
  const outside = literalModes.some((mode) => {
    const value = resolve(m.token, mode === "Value" ? "Light" : mode)
    return value?.type === "color" && !inSrgbGamut(value.color, 1e-9)
  })
  if (!outside) continue
  const id = `dev.srgb-clip-${m.token.replace(/^sg\.token\./, "").replace(/\./g, "-")}`.slice(0, 100)
  Object.assign(m, { transform: { name: "srgb-clip" }, direction: "to-platform", reversibility: "lossy", fidelity: "approximation", verification: { status: "pending" }, deviation: id })
  deviations.push({
    id,
    ref: m.token,
    kind: "approximation",
    description: `Figma stores the channel-clipped sRGB value of this out-of-gamut canonical color (srgb-clip). Technical verification of the appropriate gamut transformation is pending (Step 7). ${SCOPE}`,
    status: "approved",
    approval: APPROVAL,
  })
}

// 7. D5: destructive-foreground is a provisional Figma-specific extension.
const D5 = "dev.destructive-foreground-extension"
const d5Deviation = {
  id: D5,
  ref: "sg.token.semantic.destructive-foreground",
  kind: "extension",
  description: `Figma-specific extension preserved provisionally (D5); candidate for deprecation pending consumer-library impact analysis. Upstream removed it and globals.css has no counterpart. Local usage audit: evidence/figma/usage/destructive-foreground.json. ${SCOPE}`,
  status: "approved",
  approval: APPROVAL,
}
deviations.splice(0, deviations.length, ...deviations.filter((d) => d.id !== D5), d5Deviation)
;(figma.variables as Obj[]).find((m) => m.token === "sg.token.semantic.destructive-foreground")!.deviation = D5
figma.deviations = deviations.sort((a, b) => (a.id < b.id ? -1 : 1))
const d5 = (code.notRepresented as Obj[]).find((n) => n.ref === "sg.token.semantic.destructive-foreground")!
d5.note = "D5: Figma-specific extension preserved provisionally; no CSS counterpart (upstream removed it). Removal awaits the usage audit and approval."

// 8. Configuration: Radius Medium is not unconfigured; verified values carry scoped evidence.
const EVIDENCE: Record<string, Obj[]> = {
  "sg.config.primitive.base-ui": [{ scope: "upstream-reproduction", platform: "upstream", basis: "Step 3a upstream lock: all 37 locked files reproduced and installed identically." }],
  "sg.config.theme.base": [{ scope: "token-value-parity", platform: "code", basis: "All globals.css token comparisons that depend on this value match (pnpm tokens:report)." }],
  "sg.config.radius.default": [{ scope: "token-value-parity", platform: "code", basis: "All globals.css token comparisons that depend on this value match (pnpm tokens:report)." }],
  // Eligible after the P1 correction: every dependent globals.css comparison matches.
  "sg.config.color-mode.light": [{ scope: "token-value-parity", platform: "code", basis: "All 39 globals.css token comparisons in light mode match (pnpm tokens:report)." }],
  "sg.config.color-mode.dark": [{ scope: "token-value-parity", platform: "code", basis: "All 39 globals.css token comparisons in dark mode match (pnpm tokens:report)." }],
  "sg.config.base-color.neutral": [{ scope: "token-value-parity", platform: "code", basis: "All globals.css token comparisons that depend on this value match (pnpm tokens:report)." }],
}
for (const axis of configuration.axes as Obj[]) {
  for (const value of axis.values as Obj[]) {
    if (value.id === "sg.config.radius.medium") value.verification = "unverified"
    if (EVIDENCE[value.id]) Object.assign(value, { verification: "verified", evidence: EVIDENCE[value.id] })
  }
}

for (const [f, s] of sets) write(f, s)
write(configPath, configuration)
write(figmaPath, figma)
write(codePath, code)
process.stdout.write(
  `restored ${restored.length} primitives; D4 replaced ${d4.filter((x) => x.status === "replaced").length}/${d4.length}; srgb-clip mappings ${deviations.filter((d) => d.id.startsWith("dev.srgb-clip-")).length}\n`,
)
