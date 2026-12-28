// Step 3c token report: inventory and drift, resolution, Figma and CSS parity, discrepancies,
// configuration evidence, licensing classification and impact. Deterministic: inputs are
// files, every list is sorted, numbers are rounded only for output (round6).
// Reports describe; they never change contracts, bindings, Figma or CSS.

import {
  buildModel,
  clampToSrgb,
  compareValues,
  consumersFrom,
  createResolver,
  impactOf,
  resolveConfiguration,
  round6,
  serializeResolved,
  type ResolvedValue,
  type TokenModel,
} from "@shadgentic/tokens"
import { customProperties, parseCssValue } from "@shadgentic/tokens"
import { optionParity, type OptionResult, type ShadcnOptions } from "./option-parity.ts"
import { analyzeD4, type D4Finding } from "./d4.ts"
import { PLACEHOLDER_MODES } from "./import.ts"
import { figmaResolver, type FigmaResolved } from "./figma-resolve.ts"
import type { Snapshot } from "@shadgentic/tokens"

type Obj = Record<string, any>

export interface ReportInputs {
  snapshot: Snapshot
  configuration: Obj
  tokenSets: Obj[]
  figmaBinding: Obj
  codeBinding: Obj
  globalsCss: string
  tailwindThemeCss: string
  /** Whether every upstream file in the lock is reproduced (Step 3a). */
  upstreamReproduced: { files: number; verified: number }
  /** Component source by component name (apps/website ui or ai-elements), when it exists. */
  componentSource: (component: string) => { path: string; text: string } | undefined
  /** Read-only Figma usage audit of destructive-foreground (D5). */
  d5Audit: Obj
  /** shadcn/ui's option data at the locked commit (evidence/upstream/shadcn-options.json). */
  shadcnOptions: ShadcnOptions
}

/** Step 0 audit figures (docs/discovery/0001-step0-audit.md), the drift baseline. */
export const STEP0 = {
  collections: {
    Primitives: { modes: ["Value"], variables: 491 },
    Mode: { modes: ["Light", "Dark"], variables: 136 },
    Style: { modes: ["Nova", "Vega", "Maia", "Lyra", "Mira", "Luma", "Sera", "Rhea", "Custom"], variables: 901 },
    Radius: { modes: ["Default", "None", "Small", "Medium", "Large", "Custom"], variables: 10 },
    "Base Color": { modes: ["Neutral", "Stone", "Zinc", "Mauve", "Olive", "Mist", "Taupe", "Custom"], variables: 142 },
    Theme: { modes: ["Base", "Blue", "Violet", "Green", "Red", "Orange", "Rose", "Amber", "Teal", "Custom"], variables: 36 },
    Font: { modes: ["Inter", "Geist", "Figtree", "DM Sans", "Manrope", "Noto Sans", "Roboto", "Public Sans", "JetBrains Mono", "Custom"], variables: 6 },
    Heading: { modes: ["Inherit", "Inter", "Geist", "Figtree", "Space Grotesk", "Montserrat", "Playfair Display", "Lora", "EB Garamond", "Custom"], variables: 3 },
    "Menu Accent": { modes: ["Subtle", "Bold"], variables: 4 },
    Menu: { modes: ["Default", "Inverted", "Default Translucent", "Inverted Translucent"], variables: 11 },
  } as Record<string, { modes: string[]; variables: number }>,
  styleAliasVariables: 780,
  modeCore: 33,
  modeNonCore: 103,
  d4RawColorVariables: 13,
}

const LIGHT = "sg.config.color-mode.light"
const DARK = "sg.config.color-mode.dark"
const COLOR_MODE = "sg.config.axis.color-mode"
const byString = <T>(key: (t: T) => string) => (a: T, b: T) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0)

export function buildReport(input: ReportInputs) {
  const model = buildModel([input.configuration as never], input.tokenSets as never)
  const snapshot = input.snapshot

  // ---- Inventory and drift against Step 0 ----
  const inventory = snapshot.collections.map((c) => {
    const vars = snapshot.variables.filter((v) => v.collection === c.name)
    const types: Record<string, number> = {}
    for (const v of vars) types[v.resolvedType] = (types[v.resolvedType] ?? 0) + 1
    return {
      collection: c.name,
      modes: c.modes,
      defaultMode: c.defaultMode,
      variables: vars.length,
      aliasVariables: vars.filter((v) => Object.values(v.values).some((x) => "alias" in x)).length,
      aliasValues: vars.reduce((n, v) => n + Object.values(v.values).filter((x) => "alias" in x).length, 0),
      types,
    }
  })
  const modeVars = snapshot.variables.filter((v) => v.collection === "Mode")
  const core = modeVars.filter((v) => !/^(alpha|component|inverse)\//.test(v.name))
  const rawModeColors = modeVars
    .filter((v) => v.resolvedType === "COLOR" && Object.values(v.values).some((x) => "color" in x))
    .map((v) => ({
      name: v.name,
      modes: Object.entries(v.values)
        .filter(([, x]) => "color" in x)
        .map(([m, x]) => ({ mode: m, alpha: round6((x as { color: { alpha: number } }).color.alpha) })),
    }))
  const drift: { item: string; step0: unknown; now: unknown }[] = []
  for (const c of inventory) {
    const s = STEP0.collections[c.collection]
    if (!s) drift.push({ item: `collection ${c.collection}`, step0: "absent", now: "present" })
    else {
      if (s.variables !== c.variables) drift.push({ item: `${c.collection} variables`, step0: s.variables, now: c.variables })
      if (JSON.stringify(s.modes) !== JSON.stringify(c.modes)) drift.push({ item: `${c.collection} modes`, step0: s.modes, now: c.modes })
    }
  }
  for (const name of Object.keys(STEP0.collections)) if (!inventory.some((c) => c.collection === name)) drift.push({ item: `collection ${name}`, step0: "present", now: "absent" })
  const styleAliases = inventory.find((c) => c.collection === "Style")!.aliasVariables
  if (styleAliases !== STEP0.styleAliasVariables) drift.push({ item: "Style variables with an alias value", step0: STEP0.styleAliasVariables, now: styleAliases })
  if (core.length !== STEP0.modeCore) drift.push({ item: "Mode core semantic variables", step0: STEP0.modeCore, now: core.length })
  if (modeVars.length - core.length !== STEP0.modeNonCore) drift.push({ item: "Mode derived variables (alpha, component, inverse)", step0: STEP0.modeNonCore, now: modeVars.length - core.length })
  // Step 0 did not record how it counted D4, so a different count is an inventory
  // discrepancy (I1), not confirmed library drift.

  // ---- Resolution ----
  const selectionFor = (overrides: Record<string, string>, colorMode: string) => {
    const base = resolveConfiguration(model, "sg.config.canonical", { [COLOR_MODE]: colorMode })
    if (!base.ok) throw new Error(base.diagnostics.map((d) => d.message).join("; "))
    const selection = new Map(base.selection)
    for (const [axis, value] of Object.entries(overrides)) selection.set(axis, value)
    return selection
  }
  const tokenIds = [...model.tokens.keys()].sort()
  const resolveAll = (selection: Map<string, string>) => {
    const resolver = createResolver(model, selection)
    const results = new Map(tokenIds.map((id) => [id, resolver.resolve(id)]))
    const unresolved = [...results].filter(([, r]) => r.status === "unresolved")
    return { resolver, results, summary: { resolved: results.size - unresolved.length, unresolved: unresolved.length, diagnostics: unresolved.map(([id, r]) => ({ token: id, codes: r.status === "unresolved" ? r.diagnostics.map((d) => d.code) : [] })) } }
  }
  const canonical = { light: resolveAll(selectionFor({}, LIGHT)), dark: resolveAll(selectionFor({}, DARK)) }
  const axisSweep: Obj[] = []
  for (const axis of (input.configuration.axes as Obj[]).filter((a) => a.kind === "token-mode")) {
    for (const value of axis.values as Obj[]) {
      const light = resolveAll(selectionFor({ [axis.id]: value.id }, LIGHT)).summary
      const dark = resolveAll(selectionFor({ [axis.id]: value.id }, DARK)).summary
      axisSweep.push({ axis: axis.id, value: value.id, light: { resolved: light.resolved, unresolved: light.unresolved }, dark: { resolved: dark.resolved, unresolved: dark.unresolved } })
    }
  }

  // ---- Figma parity: contracts versus the snapshot resolved the way Figma resolves ----
  // Two independent dimensions: the value, and the dependency structure. A value match does
  // not establish dependency equivalence.
  const figmaMapping = new Map((input.figmaBinding.variables as Obj[]).map((v) => [v.token as string, v]))
  const tokenOf = new Map((input.figmaBinding.variables as Obj[]).map((v) => [`${v.collection}::${v.name}`, v.token as string]))
  const clipTokens = new Set([...figmaMapping.values()].filter((m) => m.transform.name === "srgb-clip").map((m) => m.token as string))
  const modeTitle = new Map<string, { collection: string; mode: string }>()
  for (const m of input.figmaBinding.modes as Obj[]) for (const [value, title] of Object.entries(m.values as Record<string, string>)) modeTitle.set(value, { collection: m.collection, mode: title })
  const toResolved = (f: FigmaResolved, type: string): ResolvedValue | undefined => {
    if ("color" in f) return { type: "color", color: { space: "srgb", components: [f.color[0], f.color[1], f.color[2]], alpha: f.color[3] } }
    if ("float" in f) return type === "dimension" ? { type: "dimension", dimension: { value: f.float, unit: "px" } } : type === "fontWeight" ? { type: "fontWeight", fontWeight: f.float } : { type: "number", number: f.float }
    if ("string" in f) return type === "fontFamily" ? { type: "fontFamily", fontFamily: [f.string] } : { type: "string", string: f.string }
    return undefined
  }
  type Run = (typeof canonical)["light"]
  const closure = (run: Run, id: string) => {
    const seen = new Set<string>()
    const visit = (t: string) => {
      if (seen.has(t)) return
      seen.add(t)
      for (const d of run.results.get(t)?.dependencies ?? []) visit(d)
    }
    visit(id)
    return seen
  }
  const figmaParity = (colorMode: string, run: Run) => {
    const selection = selectionFor({}, colorMode)
    const modes: Record<string, string> = {}
    for (const value of selection.values()) {
      const t = modeTitle.get(value)
      if (t) modes[t.collection] = t.mode
    }
    const resolve = figmaResolver(snapshot, modes)
    const value: Record<string, number> = {}
    const dependency: Record<string, number> = {}
    const issues: Obj[] = []
    for (const v of snapshot.variables) {
      const id = tokenOf.get(`${v.collection}::${v.name}`)!
      const token = model.tokens.get(id)!
      const contract = run.results.get(id)!
      const figmaValue = toResolved(resolve(v.collection, v.name), token.type)
      let status: string
      let details: Obj | undefined
      if (contract.status !== "resolved" || !figmaValue) status = "unverified"
      else {
        const direct = compareValues(figmaValue, contract.value)
        if (direct.status === "match") status = "match-by-value"
        else {
          const via = [...closure(run, id)].filter((t) => clipTokens.has(t)).sort()
          if (via.length && contract.value.type === "color") {
            const r = compareValues(figmaValue, { type: "color", color: clampToSrgb(contract.value.color).color })
            const pending = via.some((t) => figmaMapping.get(t)!.verification.status !== "verified")
            status = r.status === "match" ? (pending ? "approximation" : "match-by-transformation") : "mismatch"
            details = { transformation: "srgb-clip", via, ...(r.status === "incomparable" ? {} : { afterTransformation: r.details }) }
          } else {
            status = "mismatch"
            details = direct.status === "incomparable" ? { reason: direct.reason } : direct.details
          }
        }
      }
      const mode = modes[v.collection] ?? snapshot.collections.find((c) => c.name === v.collection)!.modes[0]!
      const figmaRaw = v.values[mode]!
      const contractRaw = (token.value ?? token.values?.find((x) => x.select[token.axes![0]!] === selection.get(token.axes![0]!))?.value) as Obj | undefined
      const figmaRef = "alias" in figmaRaw ? tokenOf.get(`${figmaRaw.alias.collection}::${figmaRaw.alias.name}`) : undefined
      const contractRef = contractRaw && "alias" in contractRaw ? (contractRaw.alias as string) : undefined
      const dep = figmaRef
        ? contractRef
          ? figmaRef === contractRef ? "match-by-reference" : "different-reference"
          : "different-structure"
        : contractRef || (contractRaw && "derive" in contractRaw)
          ? "unbound-raw"
          : "literal"
      value[status] = (value[status] ?? 0) + 1
      dependency[dep] = (dependency[dep] ?? 0) + 1
      if (status !== "match-by-value" || (dep !== "match-by-reference" && dep !== "literal")) {
        issues.push({ token: id, value: status, dependency: dep, ...(details ? { details } : {}) })
      }
    }
    return { modes, value: sortKeys(value), dependency: sortKeys(dependency), issues }
  }
  const figma = { light: figmaParity(LIGHT, canonical.light), dark: figmaParity(DARK, canonical.dark) }

  // ---- CSS parity: contracts versus globals.css (static implementation evidence) ----
  const root = customProperties(input.globalsCss, ":root")
  const dark = customProperties(input.globalsCss, ".dark")
  const theme = customProperties(input.globalsCss, "@theme inline")
  const codeParity = (colorMode: string, run: Run) => {
    const vars = new Map([...root, ...(colorMode === DARK ? dark : []), ...theme])
    const entries = (input.codeBinding.tokens as Obj[]).map((m) => {
      const name = m.transform.params.name as string
      const contract = run.results.get(m.token)!
      const css = vars.has(name) ? parseCssValue(vars.get(name)!, vars) : undefined
      if (!css) return { token: m.token, css: name, status: "unverified", reason: "missing in CSS" }
      if (!css.ok) return { token: m.token, css: name, status: "unverified", reason: `unparsed: ${css.raw}` }
      if (contract.status !== "resolved") return { token: m.token, css: name, status: "unverified", reason: "unresolved contract" }
      // A css-ratio declares the token over its per token (a line height over its font size), as a number.
      const per = m.transform.name === "css-ratio" ? run.results.get(m.transform.params.per as string) : undefined
      const perPx = per?.status === "resolved" && per.value.type === "dimension" ? per.value.dimension.value * (per.value.dimension.unit === "rem" ? 16 : 1) : undefined
      if (m.transform.name === "css-ratio" && (perPx === undefined || css.value.type !== "number")) return { token: m.token, css: name, status: "unverified", reason: "ratio without its per value" }
      const r = compareValues(perPx === undefined || css.value.type !== "number" ? css.value : { type: "dimension", dimension: { value: css.value.number * perPx, unit: "px" } }, contract.value)
      return {
        token: m.token,
        css: name,
        status: r.status === "match" ? "match-by-value" : r.status === "mismatch" ? "mismatch" : "unverified",
        cssValue: vars.get(name),
        contractValue: serializeResolved(contract.value),
        ...(r.status === "incomparable" ? { reason: r.reason } : { details: r.details }),
      }
    })
    const count = (s: string) => entries.filter((e) => e.status === s).length
    return { "match-by-value": count("match-by-value"), mismatch: count("mismatch"), unverified: count("unverified"), entries }
  }
  const css = { light: codeParity(LIGHT, canonical.light), dark: codeParity(DARK, canonical.dark) }

  // ---- Configuration evidence (scoped) and equivalences ----
  const touched = new Map<string, { match: number; other: number }>()
  for (const [colorMode, run, parity] of [
    [LIGHT, canonical.light, css.light],
    [DARK, canonical.dark, css.dark],
  ] as const) {
    const selection = selectionFor({}, colorMode)
    for (const e of parity.entries) {
      const values = new Set<string>([colorMode])
      for (const t of closure(run, e.token)) for (const a of model.tokens.get(t)?.axes ?? []) values.add(selection.get(a)!)
      for (const v of values) {
        const t = touched.get(v) ?? { match: 0, other: 0 }
        if (e.status === "match-by-value") t.match++
        else t.other++
        touched.set(v, t)
      }
    }
  }
  const lockOk = input.upstreamReproduced.files > 0 && input.upstreamReproduced.verified === input.upstreamReproduced.files
  const supports = (valueId: string, claim: Obj): string | undefined => {
    if (claim.scope === "upstream-reproduction" && claim.platform === "upstream") {
      return lockOk ? undefined : `upstream lock: ${input.upstreamReproduced.verified}/${input.upstreamReproduced.files} reproduced`
    }
    if (claim.scope === "token-value-parity" && claim.platform === "code") {
      const t = touched.get(valueId)
      return t && t.match > 0 && t.other === 0 ? undefined : `globals.css comparisons depending on it: ${t?.match ?? 0} match, ${t?.other ?? 0} other`
    }
    if (claim.scope === "upstream-option-parity" && claim.platform === "figma") {
      const r = optionOf.get(valueId)
      return r && r.checked > 0 && !r.mismatches.length ? undefined : `shadcn option comparisons: ${r?.checked ?? 0} checked, ${r?.mismatches.length ?? "no"} differing`
    }
    return `the report produces no ${claim.scope} evidence for ${claim.platform}`
  }
  // The Figma library's option modes against shadcn's option data.
  const options = optionParity(snapshot, input.shadcnOptions)
  const optionOf = new Map<string, OptionResult>()
  for (const m of input.figmaBinding.modes as Obj[]) {
    for (const [value, title] of Object.entries(m.values as Record<string, string>)) {
      const r = options.find((o) => o.collection === m.collection && o.mode === title)
      if (r) optionOf.set(value, r)
    }
  }
  const collectionOfAxis = new Map((input.figmaBinding.modes as Obj[]).map((m) => [m.axis as string, m.collection as string]))
  const repeatsDefault = (axis: Obj, value: Obj) => {
    const collection = collectionOfAxis.get(axis.id)
    const def = (axis.values as Obj[]).find((x) => x.id === axis.default)
    if (!collection || !def) return false
    return snapshot.variables.filter((v) => v.collection === collection).every((v) => JSON.stringify(v.values[value.title]) === JSON.stringify(v.values[def.title]))
  }
  const configurationEvidence: Obj[] = []
  const equivalences: Obj[] = []
  const claimErrors: string[] = []
  for (const axis of input.configuration.axes as Obj[]) {
    for (const value of axis.values as Obj[]) {
      const t = touched.get(value.id)
      configurationEvidence.push({
        value: value.id,
        contract: value.verification,
        claims: (value.evidence ?? []).map((c: Obj) => `${c.scope}/${c.platform}`),
        codeTokenValueParity: t ? { match: t.match, other: t.other } : null,
        eligibleForCodeTokenValueParity: Boolean(t && t.match > 0 && t.other === 0),
        upstreamOptionParity: optionOf.has(value.id) ? { checked: optionOf.get(value.id)!.checked, mismatches: optionOf.get(value.id)!.mismatches.length } : null,
      })
      if (value.verification === "verified") {
        if (!(value.evidence ?? []).length) claimErrors.push(`${value.id} is declared verified without scoped evidence.`)
        for (const c of value.evidence ?? []) {
          const problem = supports(value.id, c)
          if (problem) claimErrors.push(`${value.id}: ${c.scope}/${c.platform} evidence is not supported (${problem}).`)
        }
      }
      const isDefault = value.id === axis.default
      if (value.verification === "unconfigured" && !(PLACEHOLDER_MODES.has(value.title) && repeatsDefault(axis, value))) {
        claimErrors.push(`${value.id} is declared unconfigured but is not a placeholder mode repeating the default.`)
      }
      if (!isDefault && !PLACEHOLDER_MODES.has(value.title) && axis.kind === "token-mode" && repeatsDefault(axis, value)) {
        equivalences.push({ value: value.id, equivalentTo: axis.default, scope: "figma-variable-values", note: "Equal Figma variable values; not a configuration status." })
      }
    }
  }

  // ---- D4: raw Mode colors ----
  const cssNameOf = new Map<string, string>((input.codeBinding.tokens as Obj[]).map((m) => [m.token, (m.transform.params.name as string).slice(2)]))
  const byMode = { Light: canonical.light, Dark: canonical.dark }
  const d4 = analyzeD4({
    snapshot,
    resolve: (id, mode) => {
      const r = byMode[mode as "Light" | "Dark"].results.get(id)
      return r?.status === "resolved" ? r.value : undefined
    },
    tokenOf,
    cssNameOf,
    componentSource: input.componentSource,
  }).map((f) => {
    const token = model.tokens.get(f.token)!
    const applied = f.modes.every((m) => {
      if (m.status !== "verified") return true
      const variant = token.values?.find((x) => x.select["sg.config.axis.color-mode"] === `sg.config.color-mode.${m.mode.toLowerCase()}`)
      return JSON.stringify(variant?.value) === JSON.stringify(m.value)
    })
    return { ...f, contractApplied: f.status === "replaced" ? applied : false }
  })

  // ---- Licensing classification ----
  const tailwind = new Map<string, ResolvedValue>()
  for (const m of input.tailwindThemeCss.matchAll(/--color-([a-z]+(?:-\d+)?)\s*:\s*([^;]+);/g)) {
    const parsed = parseCssValue(m[2]!.trim())
    if (parsed.ok) tailwind.set(m[1]!, parsed.value)
  }
  const tailwindEvidence = { claimed: 0, exact: 0, afterClamp: 0, mismatch: [] as Obj[] }
  const licensing = input.tokenSets.map((set) => {
    const overrides: Record<string, number> = {}
    const licenses: Record<string, number> = {}
    for (const t of set.tokens as Obj[]) {
      if (t.license) licenses[t.license.spdx] = (licenses[t.license.spdx] ?? 0) + 1
      if (!t.provenance) continue
      const key = `${t.provenance.class}${t.provenance.sources ? ` (${t.provenance.sources.map((s: Obj) => s.project).join(", ")})` : ""}`
      overrides[key] = (overrides[key] ?? 0) + 1
      if (t.provenance.sources?.some((s: Obj) => s.project === "tailwindlabs/tailwindcss")) {
        tailwindEvidence.claimed++
        const reference = tailwind.get((t.id as string).replace(/^sg\.token\.base\.color\./, "").replace(".", "-"))
        const ours = canonical.light.results.get(t.id)!
        if (!reference || reference.type !== "color" || ours.status !== "resolved") {
          tailwindEvidence.mismatch.push({ token: t.id, reason: reference ? "unresolved" : "not in Tailwind theme.css" })
          continue
        }
        if (compareValues(reference, ours.value).status === "match") tailwindEvidence.exact++
        else if (compareValues({ type: "color", color: clampToSrgb(reference.color).color }, ours.value).status === "match") tailwindEvidence.afterClamp++
        else tailwindEvidence.mismatch.push({ token: t.id })
      }
    }
    return {
      tokenSet: set.id,
      license: set.license.spdx,
      provenance: set.provenance.class,
      sources: (set.provenance.sources ?? []).map((s: Obj) => `${s.project}@${s.revision} (${s.license})`),
      tokens: (set.tokens as Obj[]).length,
      inheritSetProvenance: (set.tokens as Obj[]).filter((t) => !t.provenance).length,
      tokenOverrides: sortKeys(overrides),
      tokenLicenses: sortKeys(licenses),
    }
  })

  // ---- Impact ----
  const consumers = consumersFrom([], [input.figmaBinding as never, input.codeBinding as never])
  const impactSummary = (id: string) => {
    const i = impactOf(model, id, consumers)
    return {
      token: id,
      dependentTokens: i.tokens.length,
      dependentsByTier: countBy(i.tokens.map((t) => model.tokens.get(t)!.tier)),
      figmaVariables: i.platformMappings.filter((p) => p.binding === input.figmaBinding.id).length,
      cssProperties: i.platformMappings.filter((p) => p.binding === input.codeBinding.id).map((p) => p.token),
      componentBindings: i.componentBindings,
    }
  }
  const impact = {
    note: "No component contracts exist yet; component-level impact is not available.",
    tokens: ["sg.token.base.color.red.600", "sg.token.base.color.neutral.950", "sg.token.semantic.destructive", "sg.token.semantic.primary", "sg.token.semantic.radius"]
      .filter((id) => model.tokens.has(id))
      .map(impactSummary),
  }
  // P1: restored upstream OKLCH primitives and everything that depends on them.
  const restored = input.tokenSets
    .flatMap((s) => s.tokens as Obj[])
    .filter((t) => t.provenance?.sources?.some((s: Obj) => s.project === "tailwindlabs/tailwindcss") && t.value?.literal?.color?.space === "oklch")
    .map((t) => t.id as string)
    .sort()
  const p1Dependents = new Set<string>()
  const p1Figma = new Set<string>()
  const p1Css = new Set<string>()
  const p1PerToken = restored.map((id) => {
    const i = impactOf(model, id, consumers)
    for (const t of i.tokens) p1Dependents.add(t)
    for (const p of i.platformMappings) (p.binding === input.figmaBinding.id ? p1Figma : p1Css).add(p.token)
    return { token: id, dependentTokens: i.tokens.length }
  })
  const p1Impact = {
    restoredPrimitives: restored.length,
    dependentTokens: p1Dependents.size,
    dependentsByTier: countBy([...p1Dependents].map((t) => model.tokens.get(t)!.tier)),
    figmaVariables: p1Figma.size,
    cssProperties: [...p1Css].sort(),
    canonicalChanges: {
      light: figma.light.issues.filter((x) => x.details?.transformation === "srgb-clip").length,
      dark: figma.dark.issues.filter((x) => x.details?.transformation === "srgb-clip").length,
    },
    perToken: p1PerToken.sort((a, b) => b.dependentTokens - a.dependentTokens || (a.token < b.token ? -1 : 1)),
    restored,
  }

  // ---- Discrepancies ----
  const cssIssues = [...css.light.entries.map((e) => ({ mode: "light", ...e })), ...css.dark.entries.map((e) => ({ mode: "dark", ...e }))].filter((e) => e.status !== "match-by-value")
  const figmaMismatches = [...figma.light.issues, ...figma.dark.issues].filter((x) => x.value === "mismatch" || x.value === "unverified")
  const d5Deviation = ((input.figmaBinding.deviations ?? []) as Obj[]).find((d) => d.ref === "sg.token.semantic.destructive-foreground")
  const discrepancies = [
    {
      id: "D4",
      status: "unresolved",
      summary: "Mode colors store raw sRGB literals instead of canonical references",
      count: d4.length,
      replacedInContracts: d4.filter((f) => f.status === "replaced" && f.contractApplied).length,
      keptRaw: d4.filter((f) => f.status === "kept-raw").length,
      figmaUnchanged: true,
      items: d4,
    },
    {
      id: "D5",
      status: "provisional-extension",
      summary: "destructive-foreground exists in Figma only; preserved as a Figma-specific extension",
      deviation: d5Deviation ? { id: d5Deviation.id, kind: d5Deviation.kind, status: d5Deviation.status } : null,
      present: { figma: modeVars.some((v) => v.name === "destructive-foreground"), css: root.has("--destructive-foreground") },
      usageAudit: input.d5Audit.result,
      auditScope: input.d5Audit.scope,
    },
    {
      id: "P1",
      status: "canonical-restored; figma-approximation-pending",
      summary: "Canonical colors keep upstream OKLCH; Figma stores channel-clipped sRGB (srgb-clip, verification pending)",
      restoredPrimitives: restored.length,
      figmaApproximations: { light: figma.light.value.approximation ?? 0, dark: figma.dark.value.approximation ?? 0 },
    },
    {
      id: "I1",
      status: "unconfirmed",
      summary: "D4 count differs from Step 0; Step 0 did not record its counting method, so this is not confirmed library drift",
      step0: STEP0.d4RawColorVariables,
      now: rawModeColors.length,
    },
    ...(cssIssues.length ? [{ id: "C1", status: "unresolved", summary: "Contract values differ from globals.css", count: cssIssues.length, items: cssIssues }] : []),
    ...(figmaMismatches.length ? [{ id: "F1", status: "unresolved", summary: "Contract values differ from Figma beyond declared transformations", count: figmaMismatches.length, items: figmaMismatches }] : []),
    ...(drift.length ? [{ id: "S0", status: "observed", summary: "Inventory drift since Step 0", items: drift }] : []),
  ]

  return {
    reportVersion: 2,
    snapshot: { capturedAt: snapshot.capturedAt, variables: snapshot.variables.length, collections: snapshot.collections.length, completeness: snapshot.completeness },
    inventory,
    drift,
    resolution: { canonical: { light: canonical.light.summary, dark: canonical.dark.summary }, axisSweep },
    parity: {
      tolerances: "sRGB channel 0.002, alpha 0.001, dimension 1e-6 px, number 1e-6, strings exact",
      scope: "token-value-parity (static). Not configuration or component conformance, not rendering.",
      figma,
      css,
    },
    configurationEvidence,
    optionParity: options.map((o) => ({ ...o, mismatches: o.mismatches.slice(0, 20), mismatchCount: o.mismatches.length })),
    equivalences,
    claimErrors,
    licensing: { tokenSets: licensing, tailwindEvidence },
    impact,
    p1Impact,
    discrepancies,
  }
}

function countBy(values: string[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const v of [...values].sort()) out[v] = (out[v] ?? 0) + 1
  return out
}

function sortKeys(o: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))
}

export type TokenReport = ReturnType<typeof buildReport>
export type { TokenModel }
