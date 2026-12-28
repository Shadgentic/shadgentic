// Platform bindings (Figma, code). Bindings describe how a platform implements canonical
// contracts; they never redefine them. Semantics: docs/specs/bindings.md.
// Transformation semantics come from the versioned vocabulary, never from code here;
// TRANSFORM_PARAM_CHECKS only validates parameters and must cover exactly the vocabulary.

import { escapePointerToken, transformVocabulary, type FigmaBinding, type TransformDefinition } from "@shadgentic/contracts"
import { LimitExceeded, overlaps, toDnf, type Clause, type Limits, type Value } from "../conditions.ts"
import type { CodeBindingDoc, ComponentDoc, FigmaBindingDoc, LoadedDocument, PatternDoc, RuleContext } from "../context.ts"
import { componentConditionScope, propDomain, satisfies } from "./components.ts"

type Platform = "figma" | "code"
type Reversibility = "reversible" | "contextual" | "lossy"
type Cardinality = "one-to-one" | "one-to-many" | "many-to-one"
type BindingDoc = FigmaBindingDoc | CodeBindingDoc
type Mapping = FigmaBinding.MappingFields
type Target = Mapping["target"]
type Transform = Mapping["transform"]
type Deviation = NonNullable<FigmaBindingDoc["deviations"]>[number]
type NotRepresented = NonNullable<FigmaBindingDoc["notRepresented"]>[number]
type TokenMapping = FigmaBinding.TokenMappingFields

const STRENGTH: Record<Reversibility, number> = { reversible: 2, contextual: 1, lossy: 0 }

/** Parameter checks per transform name. Keys must equal the vocabulary (tested). */
export const TRANSFORM_PARAM_CHECKS: Record<string, (t: Transform, m: MappingContext) => void> = {
  "value-map": () => {},
  "presence-as-variant": () => {},
  passthrough: () => {},
  "state-as-variant": (t, m) => {
    if (t.name !== "state-as-variant" || !("states" in m.mapping.target)) return
    const targets = m.mapping.target.states
    const precedence = t.params.precedence
    if (precedence.length !== targets.length || targets.some((s) => !precedence.includes(s))) {
      m.report("SG-B008", "/transform/params/precedence", `Precedence must list exactly the target states: ${targets.join(", ")}.`)
    }
    const options = m.figmaOptions
    if (options && !options.includes(t.params.rest)) {
      m.report("SG-B004", "/transform/params/rest", `Rest value "${t.params.rest}" is not an option of "${m.platformName}".`)
    }
    if (m.mapping.values?.some((p) => p.platform.includes(t.params.rest))) {
      m.report("SG-B004", "/transform/params/rest", `Rest value "${t.params.rest}" is also used by a value pair.`)
    }
  },
  "slot-as-boolean": () => {},
  "instance-swap": () => {},
  "content-sample": (_t, m) => {
    const target = m.mapping.target
    if ("prop" in target && m.component.props?.find((p) => p.id === target.prop)?.type !== "content") {
      m.report("SG-B009", "/target", "content-sample maps only content props.")
    }
  },
  variable: () => {},
  "alpha-as-opacity": () => {},
  "css-variable": () => {},
  "css-ratio": () => {},
  "css-derived": () => {},
  "srgb-clip": () => {},
  selector: (t, m) => {
    if (t.name !== "selector") return
    const target = m.mapping.target
    const p = t.params
    const ok =
      "state" in target ? true : "part" in target ? "data" in p || "attribute" in p || "element" in p : "context" in target ? "attribute" in p || "data" in p : false
    if (!ok) m.report("SG-B009", "/transform/params", "Selector kind does not fit the target.")
  },
}

interface MappingContext {
  /** Absolute pointer of the mapping. */
  at: string
  mapping: Mapping
  component: ComponentDoc
  figmaOptions?: string[]
  platformName: string
  report(code: Parameters<RuleContext["report"]>[0]["code"], pointer: string, message: string): void
}

interface ComponentEntryContext {
  ctx: RuleContext
  doc: LoadedDocument & { kind: "binding.figma" | "binding.code" }
  platform: Platform
  path: string
  pointer: string
  component: ComponentDoc
  deviations: Map<string, Deviation>
  usedDeviations: Set<string>
  /** Figma: coverage collected per set and reported over all sets of the contract. */
  coverage?: Coverage[]
}

const SUPPORTED_VOCABULARIES = ["0.2.0", "0.3.0", transformVocabulary.version]
const versionAtLeast = (v: string, min: string) => {
  const [a, b] = [v, min].map((x) => x.split(".").map(Number))
  for (let i = 0; i < 3; i++) if (a![i] !== b![i]) return a![i]! > b![i]!
  return true
}

export function checkPlatformBindings(ctx: RuleContext, limits: Limits): void {
  const seen = new Map<string, string>()
  for (const doc of ctx.documents) {
    if (doc.kind !== "binding.figma" && doc.kind !== "binding.code") continue
    checkBinding(ctx, doc, limits, seen)
  }
}

function checkBinding(
  ctx: RuleContext,
  doc: LoadedDocument & { kind: "binding.figma" | "binding.code" },
  limits: Limits,
  seen: Map<string, string>,
) {
  const data = doc.data as BindingDoc
  const platform: Platform = doc.kind === "binding.figma" ? "figma" : "code"
  const path = doc.path
  const report = (code: Parameters<RuleContext["report"]>[0]["code"], pointer: string, message: string) =>
    ctx.report({ code, path, pointer, entityId: data.id, message })

  // Vocabulary versions are additive: a binding may declare any supported version, and only the
  // transforms available in that version (see `since`) apply to it.
  if (!SUPPORTED_VOCABULARIES.includes(data.transformVocabulary)) {
    report("SG-B009", "/transformVocabulary", `Transform vocabulary "${data.transformVocabulary}" is not supported; expected one of ${SUPPORTED_VOCABULARIES.join(", ")}.`)
  }

  const bindingDeviations = indexDeviations(ctx, data.deviations, path, "/deviations", data.id)
  const usedBinding = new Set<string>()

  // Tokens and token-set coverage.
  const tokenMappings: TokenMapping[] = doc.kind === "binding.figma" ? (doc.data.variables ?? []) : (doc.data.tokens ?? [])
  const tokenListName = doc.kind === "binding.figma" ? "variables" : "tokens"
  const mappedTokens = new Set<string>()
  tokenMappings.forEach((t, i) => {
    const at = `/${tokenListName}/${i}`
    if (!ctx.tokens.has(t.token)) report("SG-B014", `${at}/token`, `Unknown token "${t.token}".`)
    if (mappedTokens.has(t.token)) report("SG-B013", `${at}/token`, `Token "${t.token}" is mapped more than once.`)
    // A ratio is read against another token (a line height over its font size), which must exist.
    const per = t.transform.name === "css-ratio" ? (t.transform.params as { per: string }).per : undefined
    if (per !== undefined && (!ctx.tokens.has(per) || per === t.token)) report("SG-B014", `${at}/transform/params/per`, `css-ratio needs another known token; "${per}" is not one.`)
    mappedTokens.add(t.token)
    checkTransformBasics(t.transform, "token", platform, t.direction, report, at)
    const effective = transformClass(transformVocabulary.transforms[t.transform.name])
    if (effective !== t.reversibility) {
      report("SG-B006", `${at}/reversibility`, `Declared ${t.reversibility}; "${t.transform.name}" is ${effective}.`)
    }
    if (effective === "lossy" && t.direction !== "to-platform") {
      report("SG-B007", `${at}/direction`, "Lossy mappings allow only to-platform automatic updates.")
    }
    if (t.transform.name === "srgb-clip") {
      const type = ctx.tokens.get(t.token)?.value.type
      if (type !== undefined && type !== "color") report("SG-B009", `${at}/transform`, `srgb-clip applies only to color tokens; "${t.token}" is ${type}.`)
      if (t.fidelity !== "approximation") report("SG-B009", `${at}/fidelity`, "srgb-clip is an approximation; declare fidelity approximation.")
    }
    requireDeviation(ctx, path, data.id, `${at}`, t.fidelity === "approximation" ? ["approximation"] : undefined, t.deviation, bindingDeviations, usedBinding)
  })
  const bindingNotRepresented = data.notRepresented ?? []
  const notRepTokens = new Set(bindingNotRepresented.map((n) => n.ref))
  ;(data.tokenSets ?? []).forEach((setId, i) => {
    const tokens = ctx.tokenSets.get(setId)
    if (!tokens) return report("SG-B014", `/tokenSets/${i}`, `Unknown token set "${setId}".`)
    for (const tokenId of tokens) {
      if (!mappedTokens.has(tokenId) && !notRepTokens.has(tokenId)) {
        report("SG-B014", `/tokenSets/${i}`, `Token "${tokenId}" is neither mapped nor declared not represented.`)
      }
    }
  })
  bindingNotRepresented.forEach((n, i) => {
    const known = ctx.tokens.has(n.ref) || ctx.axisOfValue.has(n.ref)
    if (!known) report("SG-B002", `/notRepresented/${i}/ref`, `"${n.ref}" is not a token or axis value.`)
    if (n.reason === "unsupported") {
      requireDeviation(ctx, path, data.id, `/notRepresented/${i}`, ["unsupported"], n.deviation, bindingDeviations, usedBinding, true)
    }
  })

  // Modes.
  const modeAxes = new Set<string>()
  const mappedModes = new Set<string>()
  const modes = data.modes ?? []
  modes.forEach((m, i) => {
    const at = `/modes/${i}`
    const axis = ctx.axes.get(m.axis)
    // Code bindings may also realize a context axis through an ancestor marker (in-data-[slot=…]):
    // every value is :root (no marker) or a data attribute on an ancestor.
    const ancestorContext =
      axis?.value.kind === "context" && data.kind === "binding.code" && Object.values(m.values).every((sel) => sel === ":root" || /^\[data-/.test(String(sel)))
    if (!axis || (axis.value.kind !== "token-mode" && axis.value.kind !== "color-mode" && !ancestorContext)) {
      report("SG-B015", `${at}/axis`, `"${m.axis}" is not a token-mode or color-mode axis, nor a code context axis realized by an ancestor data attribute.`)
      return
    }
    // In Figma one axis may give modes to several collections (light and dark in Mode and in a company's readable colours), once each.
    const collection = (m as { collection?: unknown }).collection
    const modeKey = typeof collection === "string" ? `${m.axis}\u0000${collection}` : m.axis
    if (mappedModes.has(modeKey)) report("SG-B015", `${at}/axis`, `Axis "${m.axis}" is mapped more than once${modeKey === m.axis ? "" : ` for ${collection}`}.`)
    mappedModes.add(modeKey)
    modeAxes.add(m.axis)
    const names = new Set<string>()
    for (const [valueId, name] of Object.entries(m.values)) {
      if (ctx.axisOfValue.get(valueId) !== m.axis) report("SG-B015", `${at}/values/${escapePointerToken(valueId)}`, `"${valueId}" is not a value of "${m.axis}".`)
      if (names.has(name!)) report("SG-B015", `${at}/values/${escapePointerToken(valueId)}`, `Mode "${name}" is used for more than one axis value.`)
      names.add(name!)
    }
    for (const v of axis.value.values) {
      if (!(v.id in m.values) && !notRepTokens.has(v.id)) {
        report("SG-B015", `${at}/values`, `Axis value "${v.id}" is neither mapped nor declared not represented.`)
      }
    }
  })
  for (const setId of data.tokenSets ?? []) {
    for (const tokenId of ctx.tokenSets.get(setId) ?? []) {
      for (const axisId of ctx.tokens.get(tokenId)?.value.axes ?? []) {
        if (!modeAxes.has(axisId)) {
          report("SG-B015", "/modes", `Token "${tokenId}" varies over "${axisId}", which has no mode mapping.`)
          modeAxes.add(axisId)
        }
      }
    }
  }

  // Components.
  const components = doc.kind === "binding.figma" ? (doc.data.components ?? []) : (doc.data.components ?? [])
  const figmaCoverage = new Map<string, { ec: ComponentEntryContext; entries: Coverage[] }>()
  // Regions of each bound pattern drawn by at least one of its sets.
  const patternRegions = new Map<string, { at: string; regions: Set<string> }>()
  components.forEach((entry, i) => {
    const at = `/components/${i}`
    const pattern = ctx.patterns.get(entry.use.contract)
    if (pattern && platform === "code") return report("SG-B001", `${at}/use/contract`, `Pattern "${entry.use.contract}" has no code binding: it has no code export of its own (ADR S6-97).`)
    const contract = pattern ? { ...pattern, value: patternAsComponent(pattern.value) } : ctx.components.get(entry.use.contract)
    if (!contract) return report("SG-B001", `${at}/use/contract`, `Unknown component or pattern contract "${entry.use.contract}".`)
    if (pattern) for (const a of (entry as FigmaEntry).anatomy ?? []) (patternRegions.get(entry.use.contract) ?? patternRegions.set(entry.use.contract, { at, regions: new Set() }).get(entry.use.contract)!).regions.add(a.part)
    if (!satisfies(contract.value.version, entry.use.range)) {
      report("SG-B001", `${at}/use/range`, `"${entry.use.contract}" is at ${contract.value.version}, outside ${entry.use.range}.`)
    }
    const owner = `${data.owner.kind}:${data.owner.id}`
    const library = doc.kind === "binding.figma" ? `figma:${doc.data.library.name}` : `code:${doc.data.platform.framework}/${doc.data.platform.styling}/${doc.data.platform.primitive}`
    // Several Figma component sets may map one contract (one entry per set); code binds once.
    const set = doc.kind === "binding.figma" ? `|${(entry as FigmaEntry).set.name}` : ""
    const key = `${library}|${owner}|${entry.use.contract}${set}`
    if (seen.has(key)) report("SG-B013", `${at}/use`, `"${entry.use.contract}" is already bound for this platform, library and owner${set ? ` and component set` : ""} at ${seen.get(key)}.`)
    else seen.set(key, `${path}#${at}`)

    const deviations = new Map([...bindingDeviations, ...indexDeviations(ctx, entry.deviations, path, `${at}/deviations`, data.id)])
    const ec: ComponentEntryContext = {
      ctx,
      doc,
      platform,
      path,
      pointer: at,
      component: contract.value,
      deviations,
      usedDeviations: new Set(),
      ...(doc.kind === "binding.figma" ? { coverage: (figmaCoverage.get(entry.use.contract) ?? figmaCoverage.set(entry.use.contract, { ec: undefined as unknown as ComponentEntryContext, entries: [] }).get(entry.use.contract)!).entries } : {}),
    }
    const group = figmaCoverage.get(entry.use.contract)
    if (group && !group.ec) group.ec = ec
    checkComponentEntry(ec, entry as FigmaEntry | CodeEntry, limits)
    entry.deviations?.forEach((dev, j) => {
      if (!ec.usedDeviations.has(dev.id)) report("SG-D003", `${at}/deviations/${j}`, `Deviation "${dev.id}" is never referenced.`)
      checkDeviationRef(ctx, path, data.id, dev, contract.value, `${at}/deviations/${j}/ref`)
    })
    for (const id of ec.usedDeviations) if (bindingDeviations.has(id)) usedBinding.add(id)
  })

  // Figma coverage over the union of a contract's sets, reported at its first entry.
  for (const { ec, entries } of figmaCoverage.values()) reportCoverage(ec, entries, (code, p, message) => report(code, `${ec.pointer}${p}`, message))
  // A pattern binding draws every region of the pattern in at least one of its sets.
  for (const [id, { at, regions }] of patternRegions) {
    for (const r of ctx.patterns.get(id)!.value.regions) if (!regions.has(r.id)) report("SG-B010", `${at}/anatomy`, `Region "${r.id}" of "${id}" is not mapped.`)
    // Required pattern-owned parts too (ADR S6-101); optional parts may stay unmapped.
    for (const p of ctx.patterns.get(id)!.value.parts ?? []) {
      if (!regions.has(p.id) && (p.cardinality === "1" || p.cardinality === "1..n")) report("SG-B010", `${at}/anatomy`, `Part "${p.id}" of "${id}" is not mapped.`)
    }
  }

  data.deviations?.forEach((dev, j) => {
    if (!usedBinding.has(dev.id)) report("SG-D003", `/deviations/${j}`, `Deviation "${dev.id}" is never referenced.`)
    if (!ctx.tokens.has(dev.ref) && !ctx.axisOfValue.has(dev.ref)) {
      report("SG-D002", `/deviations/${j}/ref`, `Deviation "${dev.id}" refers to unknown "${dev.ref}".`)
    }
  })
}

type FigmaEntry = NonNullable<FigmaBindingDoc["components"]>[number]
type CodeEntry = NonNullable<CodeBindingDoc["components"]>[number]

type Coverage = { covered: Map<string, Set<Value> | true>; notRep: Map<string, Set<Value> | true>; fully: Set<string> }
const union = (maps: Map<string, Set<Value> | true>[]) => {
  const out = new Map<string, Set<Value> | true>()
  for (const m of maps) for (const [k, v] of m) {
    const prev = out.get(k)
    out.set(k, prev === true || v === true ? true : new Set([...(prev ?? []), ...v]))
  }
  return out
}

/** Coverage of canonical members (declared completeness, not verified conformance) over one or more entries. */
function reportCoverage(ec: ComponentEntryContext, entries: Coverage[], report: (code: "SG-B010", pointer: string, message: string) => void) {
  const { ctx, component, path } = ec
  const covered = union(entries.map((e) => e.covered))
  const notRepMembers = union(entries.map((e) => e.notRep))
  const fully = new Set(entries.flatMap((e) => [...e.fully]))
  for (const { key, domain } of requiredMembers(ctx, component)) {
    const c = covered.get(key)
    const n = notRepMembers.get(key)
    if (c !== undefined && n !== true && !fully.has(key)) {
      if (!ctx.partialCoverage.has(path)) ctx.partialCoverage.set(path, new Set())
      ctx.partialCoverage.get(path)!.add(`${component.id}#${key}`)
    }
    if (c === true || n === true) continue
    if (!c && !n) {
      report("SG-B010", "", `"${key}" is neither mapped nor declared not represented.`)
      continue
    }
    for (const v of domain ?? []) {
      if (!(c as Set<Value> | undefined)?.has(v) && !(n as Set<Value> | undefined)?.has(v)) {
        report("SG-B010", "", `Value ${JSON.stringify(v)} of "${key}" is neither mapped nor declared not represented.`)
      }
    }
  }

}

function checkComponentEntry(ec: ComponentEntryContext, entry: FigmaEntry | CodeEntry, limits: Limits) {
  const { ctx, path, pointer, component } = ec
  const report = (code: Parameters<RuleContext["report"]>[0]["code"], at: string, message: string) =>
    ctx.report({ code, path, pointer: `${pointer}${at}`, entityId: component.id, message })

  interface Item {
    at: string
    mapping: Mapping
    name: string
    options?: string[]
    figmaType?: string
    uniqueName: boolean
  }
  const items: Item[] =
    ec.platform === "figma"
      ? (entry as FigmaEntry).properties.map((p, i) => ({
          at: `/properties/${i}`,
          mapping: p,
          name: p.figma.name,
          options: p.figma.options,
          figmaType: p.figma.type,
          uniqueName: true,
        }))
      : [
          // A prop scoped to an export is unique per export and name (EmptyMedia's variant beside Item's).
          ...((entry as CodeEntry).props ?? []).map((m, i) => ({ at: `/props/${i}`, mapping: m, name: m.export ? `${m.export}.${m.name}` : m.name, uniqueName: true })),
          ...(["states", "parts", "contexts"] as const).flatMap((k) =>
            ((entry as CodeEntry)[k] ?? []).map((m, i) => ({ at: `/${k}/${i}`, mapping: m as Mapping, name: k, uniqueName: false })),
          ),
        ]

  const scope = componentConditionScope(ctx, component, path, component.id)
  const covered = new Map<string, Set<Value> | true>()
  // Members covered unconditionally and without information loss (ADR S2-45).
  const fully = new Set<string>()
  const memberMappings = new Map<string, { at: string; priority: number; clauses: Clause[] | undefined }[]>()
  const platformValuesUsed = new Map<string, Set<string>>()
  const platformNames = new Map<string, string>()
  const rejectedNames = new Set<string>()

  for (const { at, mapping: m, name, options, figmaType, uniqueName } of items) {
    if (uniqueName) {
      if (platformNames.has(name)) report("SG-B013", at, `"${name}" is mapped more than once (also at ${platformNames.get(name)}).`)
      else platformNames.set(name, at)
    }
    const mc: MappingContext = {
      at: `${pointer}${at}`,
      mapping: m,
      component,
      figmaOptions: options,
      platformName: name,
      report: (code, p, message) => report(code, `${at}${p}`, message),
    }
    const used = checkMapping(ec, mc, figmaType, covered, fully)
    // A rejected mapping (already reported) must not also make its options look unmapped.
    if (!used) rejectedNames.add(name)
    else platformValuesUsed.set(name, new Set([...(platformValuesUsed.get(name) ?? []), ...used]))

    let clauses: Clause[] | undefined = [new Map()]
    if (m.when) {
      const tree = scope.toNormalizable(m.when, `${pointer}${at}/when`)
      try {
        clauses = tree ? toDnf(tree, scope.domains, limits) : undefined
      } catch (e) {
        if (!(e instanceof LimitExceeded)) throw e
        ctx.report({ code: "SG-P003", path, pointer: `${pointer}${at}/when`, entityId: component.id, message: e.message })
        clauses = undefined
      }
    }
    for (const member of membersOf(m.target)) {
      if (!memberMappings.has(member)) memberMappings.set(member, [])
      memberMappings.get(member)!.push({ at, priority: m.priority ?? 0, clauses })
    }
  }

  // Ambiguity: the same member mapped twice with equal priority and overlapping conditions.
  for (const [member, list] of memberMappings) {
    for (let a = 0; a < list.length; a++)
      for (let b = a + 1; b < list.length; b++) {
        const x = list[a]!, y = list[b]!
        if (x.priority !== y.priority || !x.clauses || !y.clauses) continue
        if (x.clauses.some((cx) => y.clauses!.some((cy) => overlaps(cx, cy, scope.exclusions)))) {
          report("SG-B012", y.at, `"${member}" is also mapped at ${x.at} with equal priority and overlapping conditions.`)
        }
      }
  }

  // Not represented: references, reasons and deviations.
  const notRep = (entry.notRepresented ?? []) as NotRepresented[]
  const notRepMembers = new Map<string, Set<Value> | true>()
  notRep.forEach((n, i) => {
    const at = `/notRepresented/${i}`
    if (!memberExists(component, ctx, n.ref)) report("SG-B002", `${at}/ref`, `"${n.ref}" is not a member of "${component.id}".`)
    if (ec.platform === "code" && n.ref.startsWith("prop.") && component.props?.find((p) => p.id === n.ref)?.origin === "upstream") {
      report("SG-B016", `${at}/ref`, `Upstream prop "${n.ref}" must be exposed by the code binding (preserve-upstream).`)
    }
    if (n.reason === "unsupported") requireDeviation(ctx, path, component.id, `${pointer}${at}`, ["unsupported"], n.deviation, ec.deviations, ec.usedDeviations, true)
    const key = n.ref
    if (n.value === undefined) notRepMembers.set(key, true)
    else if (notRepMembers.get(key) !== true) notRepMembers.set(key, new Set([...((notRepMembers.get(key) as Set<Value>) ?? []), n.value]))
  })

  // Coverage of canonical members: per entry for code; over every set of the contract for Figma.
  if (ec.coverage) ec.coverage.push({ covered, notRep: notRepMembers, fully })
  else reportCoverage(ec, [{ covered, notRep: notRepMembers, fully }], report)

  // Platform-only entries and coverage of platform options (Figma).
  if (ec.platform === "figma") {
    const fe = entry as FigmaEntry
    const platformOnly = new Map<string, Set<string> | true>()
    fe.platformOnly?.forEach((po, i) => {
      const at = `/platformOnly/${i}`
      if (po.option !== undefined) {
        const prop = fe.properties.find((p) => p.figma.name === po.property)
        if (prop && !prop.figma.options?.includes(po.option)) report("SG-B004", `${at}/option`, `"${po.option}" is not an option of "${po.property}".`)
        const prior = platformOnly.get(po.property)
        if (prior !== true) platformOnly.set(po.property, new Set([...(prior ?? []), po.option]))
      } else platformOnly.set(po.property, true)
      requireDeviation(ctx, path, component.id, `${pointer}${at}`, ["simulation", "extension"], po.deviation, ec.deviations, ec.usedDeviations, true)
    })
    checkAnatomy(fe, component, scope, limits, report)
    fe.properties.forEach((p, i) => {
      if (p.figma.type !== "VARIANT" || rejectedNames.has(p.figma.name)) return
      if (!p.figma.options) return report("SG-B004", `/properties/${i}/figma`, `VARIANT property "${p.figma.name}" must declare its options.`)
      const used = platformValuesUsed.get(p.figma.name) ?? new Set()
      const only = platformOnly.get(p.figma.name)
      for (const o of p.figma.options) {
        if (!used.has(o) && only !== true && !only?.has(o)) {
          report("SG-B011", `/properties/${i}/figma/options`, `Option "${o}" of "${p.figma.name}" is neither mapped nor declared platform-only.`)
        }
      }
    })
  } else {
    const ce = entry as CodeEntry
    const exportNames = new Set<string>()
    const codeProps = new Set((ce.props ?? []).map((p) => ("prop" in p.target ? p.target.prop : "")))
    ce.exports.forEach((e, i) => {
      if (exportNames.has(e.name)) report("SG-B013", `/exports/${i}/name`, `Export "${e.name}" is declared more than once.`)
      exportNames.add(e.name)
      e.covers?.forEach((c, j) => {
        if (!codeProps.has(c)) report("SG-B016", `/exports/${i}/covers/${j}`, `"${c}" is not a prop exposed by this binding.`)
      })
    })
    ;(ce.props ?? []).forEach((p, i) => {
      if (p.export && !exportNames.has(p.export)) report("SG-B016", `/props/${i}/export`, `"${p.export}" is not an export of this binding entry.`)
    })
  }
}

/**
 * Figma anatomy (docs/specs/bindings.md): each part of the contract at most once; identities name
 * a property mapping of this entry that holds a private propertyId; presence conditions are valid
 * contract conditions without part references; one layer (path and identity) never represents
 * two parts under overlapping conditions.
 */
function checkAnatomy(fe: FigmaEntry, component: ComponentEntryContext["component"], scope: ReturnType<typeof componentConditionScope>, limits: Limits, report: (code: "SG-B017" | "SG-P003", at: string, message: string) => void) {
  const parts = new Set(component.parts?.map((p) => p.id) ?? [])
  const seen = new Map<string, string>()
  const layers = new Map<string, { part: string; at: string; clauses: Clause[] }[]>()
  // Part presence decided per variant (presence-as-variant) is a variant fact and may condition a
  // representation; presence from a boolean property is not (the identity reference carries it).
  const variantParts = new Set(fe.properties.flatMap((p) => (p.transform.name === "presence-as-variant" && "partPresent" in p.target ? [p.target.partPresent] : [])))
  const hasPart = (c: unknown): boolean => !!c && typeof c === "object" && (("part" in c && !variantParts.has((c as { part: string }).part)) || Object.values(c).some((v) => (Array.isArray(v) ? v.some(hasPart) : hasPart(v))))
  fe.anatomy?.forEach((a, i) => {
    const at = `/anatomy/${i}`
    if (!parts.has(a.part)) report("SG-B017", `${at}/part`, `"${a.part}" is not a part of "${component.id}".`)
    if (seen.has(a.part)) report("SG-B017", `${at}/part`, `"${a.part}" is mapped more than once (also at ${seen.get(a.part)}).`)
    else seen.set(a.part, at)
    a.representations.forEach((r, j) => {
      const rat = `${at}/representations/${j}`
      if (r.identity) {
        const p = fe.properties.find((x) => x.figma.name === r.identity!.property)
        if (!p) report("SG-B017", `${rat}/identity/property`, `"${r.identity.property}" is not a property mapping of this component set.`)
        else if (!p.private?.propertyId) report("SG-B017", `${rat}/identity/property`, `"${r.identity.property}" has no private propertyId to resolve the identity.`)
      }
      let clauses: Clause[] = [new Map()]
      if (r.when) {
        if (hasPart(r.when)) report("SG-B017", `${rat}/when`, "Anatomy presence conditions cannot reference part presence unless a variant property decides it (presence-as-variant).")
        const tree = scope.toNormalizable(r.when as never, `${rat}/when`)
        try {
          clauses = tree ? toDnf(tree, scope.domains, limits) : []
        } catch (e) {
          if (!(e instanceof LimitExceeded)) throw e
          report("SG-P003", `${rat}/when`, e.message)
          clauses = []
        }
      }
      const key = JSON.stringify([r.path, r.identity ?? null])
      for (const other of layers.get(key) ?? []) {
        if (other.part !== a.part && other.clauses.some((x) => clauses.some((y) => overlaps(x, y, scope.exclusions)))) {
          report("SG-B017", rat, `The same layer represents "${other.part}" (at ${other.at}) under overlapping conditions: ambiguous.`)
        }
      }
      layers.set(key, [...(layers.get(key) ?? []), { part: a.part, at: rat, clauses }])
    })
  })
}

/** Checks one mapping and returns the platform values it uses. */
function checkMapping(
  ec: ComponentEntryContext,
  mc: MappingContext,
  figmaType: string | undefined,
  covered: Map<string, Set<Value> | true>,
  fully: Set<string>,
): Set<string> | undefined {
  const { mapping: m, component } = mc
  const def = transformVocabulary.transforms[m.transform.name]
  const targetKind = Object.keys(m.target)[0]!
  if (!checkTransformBasics(m.transform, targetKind, ec.platform, m.direction, mc.report, "")) return undefined
  const declared = (ec.doc.data as { transformVocabulary: string }).transformVocabulary
  if (def!.since && !versionAtLeast(declared, def!.since)) mc.report("SG-B009", "/transform/name", `"${m.transform.name}" needs transform vocabulary ${def!.since}; the binding declares ${declared}.`)
  if (figmaType && !def!.figmaPropertyTypes?.includes(figmaType)) {
    mc.report("SG-B009", "/figma/type", `"${m.transform.name}" does not apply to ${figmaType} properties.`)
  }
  TRANSFORM_PARAM_CHECKS[m.transform.name]!(m.transform, mc)

  const domain = targetDomain(ec.ctx, component, m.target)
  if (domain === undefined) {
    mc.report("SG-B002", "/target", `Target ${JSON.stringify(m.target)} is not a mappable member of "${component.id}".`)
    return undefined
  }

  const pairs = m.values ?? []
  if (def!.valuePairs === "required" && pairs.length === 0) mc.report("SG-B009", "/values", `"${m.transform.name}" requires value pairs.`)
  if (def!.valuePairs === "forbidden" && pairs.length > 0) mc.report("SG-B009", "/values", `"${m.transform.name}" does not take value pairs.`)

  // Canonical values: enum and context values, booleans, and numbers for number props.
  const canonicalSeen = new Set<Value | number>()
  const platformSeen = new Set<Value>()
  let manyCanonical = false
  let manyPlatform = false
  pairs.forEach((p, i) => {
    for (const v of p.canonical) {
      if (domain !== true && !(domain as (Value | number)[]).includes(v)) mc.report("SG-B003", `/values/${i}/canonical`, `${JSON.stringify(v)} is not a value of the target.`)
      // A number prop takes finite numbers; no other target does.
      const numberProp = "prop" in m.target && component.props?.find((x) => x.id === (m.target as { prop: string }).prop)?.type === "number"
      if (numberProp !== (typeof v === "number") || (typeof v === "number" && !Number.isFinite(v))) mc.report("SG-B003", `/values/${i}/canonical`, `${JSON.stringify(v)} does not fit the target's type.`)
      if (canonicalSeen.has(v)) mc.report("SG-B003", `/values/${i}/canonical`, `${JSON.stringify(v)} appears in more than one pair.`)
      canonicalSeen.add(v)
    }
    for (const v of p.platform) {
      if (mc.figmaOptions && !mc.figmaOptions.includes(String(v))) mc.report("SG-B004", `/values/${i}/platform`, `"${String(v)}" is not an option of "${mc.platformName}".`)
      if (figmaType === "BOOLEAN" && typeof v !== "boolean") mc.report("SG-B004", `/values/${i}/platform`, "BOOLEAN properties take true or false.")
      if (platformSeen.has(v)) mc.report("SG-B004", `/values/${i}/platform`, `${JSON.stringify(v)} appears in more than one pair.`)
      platformSeen.add(v)
    }
    if (p.canonical.length > 1) manyCanonical = true
    if (p.platform.length > 1) {
      manyPlatform = true
      if (p.preferred === undefined || !p.platform.includes(p.preferred)) {
        mc.report("SG-B007", `/values/${i}`, "One-to-many pairs need a preferred platform value from the pair.")
      }
    }
  })
  if (manyCanonical && manyPlatform) {
    // Shape is invalid; cardinality and reversibility cannot be derived from it.
    mc.report("SG-B005", "/values", "Many-to-many mappings are not allowed.")
    for (const member of "states" in m.target ? m.target.states : [Object.values(m.target)[0] as string]) covered.set(member, true)
    return undefined
  }
  const cardinality: Cardinality = manyCanonical ? "many-to-one" : manyPlatform ? "one-to-many" : "one-to-one"
  if (cardinality !== m.cardinality) {
    mc.report("SG-B005", "/cardinality", `Declared ${m.cardinality}; the value pairs are ${cardinality}.`)
  }

  const effective = weakest(transformClass(def!), cardinality === "many-to-one" ? "lossy" : "reversible")
  if (effective !== m.reversibility) mc.report("SG-B006", "/reversibility", `Declared ${m.reversibility}; effective reversibility is ${effective}.`)
  if (effective === "lossy" && m.direction !== "to-platform") {
    mc.report("SG-B007", "/direction", "Lossy mappings allow only to-platform automatic updates; observations stay possible.")
  }

  if (m.fidelity === "approximation") {
    requireDeviation(ec.ctx, ec.path, component.id, mc.at, ["approximation"], m.deviation, ec.deviations, ec.usedDeviations, true)
  } else if (m.deviation !== undefined) {
    requireDeviation(ec.ctx, ec.path, component.id, mc.at, undefined, m.deviation, ec.deviations, ec.usedDeviations)
  }

  // Record coverage.
  // A conditional mapping declares coverage but not complete coverage across all conditions.
  const unconditional = m.when === undefined
  const record = (key: string, values: Set<Value> | true, full: boolean) => {
    const prior = covered.get(key)
    if (prior === true || values === true) covered.set(key, true)
    else covered.set(key, new Set([...(prior ?? []), ...values]))
    if (full) fully.add(key)
  }
  if ("states" in m.target) {
    for (const s of m.target.states) {
      if (canonicalSeen.has(s)) record(s, true, unconditional)
      else mc.report("SG-B010", "/values", `Target state "${s}" has no value pair.`)
      const derived = component.states?.find((x) => x.id === s)?.derivedFrom
      // A derived state covers its source prop fully only if the mapping preserves the information.
      if (derived && canonicalSeen.has(s)) record(derived.prop, true, unconditional && effective === "reversible")
    }
  } else if (pairs.length > 0 && domain !== true) {
    // Enumerable domains hold enum, context and boolean values only (numbers are rejected above).
    record(Object.values(m.target)[0] as string, canonicalSeen as Set<Value>, unconditional)
  } else {
    record(Object.values(m.target)[0] as string, true, unconditional)
  }
  const used = new Set([...platformSeen].map(String))
  if (m.transform.name === "state-as-variant") used.add(m.transform.params.rest)
  return used
}

function checkTransformBasics(
  t: Transform,
  targetKind: string,
  platform: Platform,
  direction: string,
  report: (code: "SG-B009", pointer: string, message: string) => void,
  at: string,
): boolean {
  const def = transformVocabulary.transforms[t.name]
  if (!def) {
    report("SG-B009", `${at}/transform/name`, `"${t.name}" is not in transform vocabulary ${transformVocabulary.version}.`)
    return false
  }
  let ok = true
  if (!def.platforms.includes(platform)) {
    report("SG-B009", `${at}/transform/name`, `"${t.name}" is not available for ${platform} bindings.`)
    ok = false
  }
  if (!def.targets.includes(targetKind)) {
    report("SG-B009", `${at}/transform/name`, `"${t.name}" does not apply to ${targetKind} targets.`)
    ok = false
  }
  if (!def.directions.includes(direction as TransformDefinition["directions"][number])) {
    report("SG-B009", `${at}/direction`, `"${t.name}" does not support direction ${direction}.`)
  }
  return ok
}

function transformClass(def: TransformDefinition | undefined): Reversibility {
  if (!def) return "lossy"
  return def.reversibility === "from-values" ? "reversible" : def.reversibility
}

function weakest(a: Reversibility, b: Reversibility): Reversibility {
  return STRENGTH[a] <= STRENGTH[b] ? a : b
}

/** Canonical values a target can take; `true` when values are not enumerable; undefined when invalid. */
function targetDomain(ctx: RuleContext, c: ComponentDoc, target: Target): Value[] | true | undefined {
  if ("prop" in target) {
    const p = c.props?.find((x) => x.id === target.prop)
    if (!p) return undefined
    return propDomain(p) ?? true
  }
  if ("states" in target) return target.states.every((s) => c.states?.some((x) => x.id === s)) ? target.states : undefined
  if ("state" in target) return c.states?.some((x) => x.id === target.state) ? true : undefined
  if ("part" in target) return c.parts.some((x) => x.id === target.part) ? true : undefined
  if ("partPresent" in target) {
    const p = c.parts.find((x) => x.id === target.partPresent)
    return p && (p.cardinality === "0..1" || p.cardinality === "0..n") ? true : undefined
  }
  if ("partComponent" in target) {
    const p = c.parts.find((x) => x.id === target.partComponent)
    return p?.role === "slot" ? [...(p.accepts ?? [])] : undefined
  }
  const axis = ctx.axes.get(target.context)
  return c.contexts?.includes(target.context) && axis ? axis.value.values.map((v) => v.id) : undefined
}

/** Ambiguity keys: target kind plus member, so presence and component of one part do not collide. */
function membersOf(target: Target): string[] {
  if ("states" in target) return target.states.map((s) => `state:${s}`)
  const [kind, ref] = Object.entries(target)[0] as [string, string]
  return [`${kind}:${ref}`]
}

/**
 * A pattern viewed as a component for binding checks: its regions and its own parts (ADR S6-101)
 * are its parts and its contexts its only members, so property, anatomy and coverage rules apply
 * to it unchanged.
 */
function patternAsComponent(p: PatternDoc): ComponentDoc {
  return {
    ...p,
    kind: "component",
    apiPolicy: "preserve-upstream",
    parts: [...p.regions.map((r) => ({ id: r.id, role: "content", cardinality: r.cardinality })), ...(p.parts ?? []).map((x) => ({ id: x.id, role: x.role, cardinality: x.cardinality }))],
  } as unknown as ComponentDoc
}

function memberExists(c: ComponentDoc, ctx: RuleContext, ref: string): boolean {
  return (
    !!c.props?.some((p) => p.id === ref) ||
    !!c.states?.some((s) => s.id === ref) ||
    c.parts.some((p) => p.id === ref) ||
    (!!c.contexts?.includes(ref) && ctx.axes.has(ref))
  )
}

/** Members every binding must map or declare not represented, with enumerable domains. */
function requiredMembers(ctx: RuleContext, c: ComponentDoc): { key: string; domain?: Value[] }[] {
  const out: { key: string; domain?: Value[] }[] = []
  for (const p of c.props ?? []) out.push({ key: p.id, domain: p.type === "enum" ? [...p.values!] : undefined })
  for (const s of c.states ?? []) if (s.kind !== "derived") out.push({ key: s.id })
  for (const p of c.parts) if (p.role === "slot") out.push({ key: p.id })
  for (const a of c.contexts ?? []) {
    const axis = ctx.axes.get(a)
    if (axis) out.push({ key: a, domain: axis.value.values.map((v) => v.id) })
  }
  return out
}

function indexDeviations(
  ctx: RuleContext,
  list: Deviation[] | undefined,
  path: string,
  pointer: string,
  entityId: string,
): Map<string, Deviation> {
  const out = new Map<string, Deviation>()
  list?.forEach((d, i) => {
    if (out.has(d.id)) ctx.report({ code: "SG-B013", path, pointer: `${pointer}/${i}/id`, entityId, message: `Deviation "${d.id}" is declared more than once.` })
    out.set(d.id, d)
  })
  return out
}

function checkDeviationRef(ctx: RuleContext, path: string, entityId: string, d: Deviation, c: ComponentDoc, pointer: string) {
  if (memberExists(c, ctx, d.ref) || ctx.tokens.has(d.ref) || ctx.axisOfValue.has(d.ref)) return
  ctx.report({ code: "SG-D002", path, pointer, entityId, message: `Deviation "${d.id}" refers to unknown "${d.ref}".` })
}

/**
 * Requires an approved deviation of one of `kinds` when `kinds` is given, and records its use.
 * A declared approval is recorded, never treated as proof of authorization.
 */
function requireDeviation(
  ctx: RuleContext,
  path: string,
  entityId: string,
  pointer: string,
  kinds: string[] | undefined,
  id: string | undefined,
  deviations: Map<string, Deviation>,
  used: Set<string>,
  required = false,
) {
  if (id === undefined) {
    if (required || kinds) {
      ctx.report({ code: "SG-D001", path, pointer, entityId, message: `An approved ${kinds?.join(" or ") ?? ""} deviation is required.` })
    }
    return
  }
  const d = deviations.get(id)
  if (!d) {
    ctx.report({ code: "SG-D002", path, pointer: `${pointer}/deviation`, entityId, message: `Unknown deviation "${id}".` })
    return
  }
  used.add(id)
  if (kinds && (!kinds.includes(d.kind) || d.status !== "approved")) {
    ctx.report({
      code: "SG-D001",
      path,
      pointer: `${pointer}/deviation`,
      entityId,
      expected: `approved ${kinds.join(" | ")}`,
      observed: `${d.status} ${d.kind}`,
      message: `Deviation "${id}" must be an approved ${kinds.join(" or ")} deviation.`,
    })
  }
}
