// Token exploration and configuration over documentation data (public projections). Pure and
// browser-safe. Every value comes from @shadgentic/tokens; nothing here resolves on its own.
// Combination verification is never inferred from individual axis evidence (ADR S5-7).

import {
  buildModel,
  consumersFrom,
  createResolver,
  dependenciesOf,
  dependencyGraph,
  directReferences,
  resolveConfiguration,
  resolveSelection,
  selectVariant,
  serializeResolved,
  type EvaluationDiagnostic,
  type ResolvedValue,
  type Token,
} from "@shadgentic/tokens"
import { cssValue } from "./css.ts"

type Obj = Record<string, any>

/** The documentation data the explorer needs; all of it is already authorized for its audience. */
export interface ExplorerInput {
  configuration: { id: string; document: Obj } | null
  tokenSets: { id: string; document: Obj }[]
  components: { id: string; document: Obj }[]
  bindings: { id: string; kind: string; document: Obj }[]
}

export type Selection = Record<string, string>

export interface TokenSummary {
  id: string
  tokenSet: string
  tokenSetTitle: string
  namespace: string
  type: string
  tier: string
  axes: string[]
}

export interface AxisOption {
  id: string
  title: string
  kind: string
  values: { id: string; title: string; verification: string; evidence: { scope: string; platform: string }[]; disabled: boolean }[]
}

export type TokenResolution =
  | { status: "resolved"; value: unknown; css: string | undefined; dependencies: string[] }
  | { status: "unresolved"; diagnostics: EvaluationDiagnostic[] }

export interface PathStep {
  token: string
  axis?: string
  axisValue?: string
  kind: "alias" | "literal" | "derive" | "unresolved"
  definition: unknown
  references: string[]
  value: unknown | null
  diagnostics?: EvaluationDiagnostic[]
  /** For derived values: the complete path of each referenced token. */
  branches?: PathStep[][]
}

export interface CombinationStatus {
  resolution: { status: "resolved" | "unresolved"; resolved: number; unresolved: number; diagnostics: EvaluationDiagnostic[] }
  /**
   * Whether the installed implementation supports the configuration, from declared evidence only:
   * static parity for the canonical configuration, otherwise the code bindings' declared modes,
   * platform and not-represented values. Never inferred from CSS-mapped token dependencies.
   */
  implementation: {
    status: "supported" | "not-supported" | "not-established"
    axes: { axis: string; value: string; evidence: "declared" | "not-represented" | "none"; binding?: string }[]
    basis: string
  }
  /** Whether previews can show the configuration's token values through code-mapped CSS variables. */
  tokenPreview: {
    status: "canonical" | "available" | "partial" | "unavailable"
    differing: { axis: string; value: string; previewable: boolean; varyingTokens: number; reachableFromCode: number }[]
  }
  staticParity: { status: "canonical-configuration-only" | "none"; basis: string }
  runtime: { status: "pending"; basis: string }
}

/** The canonical configuration's id: a naming convention of the configuration contract. */
export const CANONICAL_CONFIGURATION = "sg.config.canonical"

export function createExplorer(input: ExplorerInput) {
  const configuration = input.configuration?.document
  const sets = input.tokenSets.map((s) => s.document)
  const model = buildModel(configuration ? [configuration as never] : [], sets as never)
  const tokens = new Map<string, Token>(model.tokens)
  const setOf = new Map<string, Obj>()
  for (const s of sets) for (const t of s.tokens as Token[]) setOf.set(t.id, s)

  const summaries: TokenSummary[] = [...tokens.values()]
    .map((t) => ({ id: t.id, tokenSet: setOf.get(t.id)!.id, tokenSetTitle: setOf.get(t.id)!.title ?? setOf.get(t.id)!.id, namespace: t.id.split(".")[2]!, type: t.type, tier: t.tier, axes: t.axes ?? [] }))
    .sort((a, b) => (a.id < b.id ? -1 : 1))

  // CSS variables only from authorized code bindings (css-variable mappings). Never invented.
  const cssVariableOf = new Map<string, string>()
  for (const b of input.bindings.filter((x) => x.kind === "binding.code")) {
    for (const m of (b.document.tokens as Obj[] | undefined) ?? []) if (m.transform?.name === "css-variable" && m.transform.params?.name) cssVariableOf.set(m.token, m.transform.params.name)
  }

  const consumers = consumersFrom(input.components.map((c) => c.document) as never, input.bindings.map((b) => b.document) as never)
  const graph = dependencyGraph(model)
  const reverse = new Map<string, string[]>()
  for (const [t, deps] of graph) for (const d of deps) reverse.set(d, [...(reverse.get(d) ?? []), t])
  const transitiveDependents = (id: string) => {
    const seen = new Set<string>()
    const visit = (t: string) => {
      for (const r of reverse.get(t) ?? []) if (!seen.has(r)) (seen.add(r), visit(r))
    }
    visit(id)
    return [...seen].sort()
  }

  const axes: AxisOption[] = ((configuration?.axes as Obj[] | undefined) ?? []).map((a) => ({
    id: a.id,
    title: a.title,
    kind: a.kind,
    values: (a.values as Obj[]).map((v) => ({
      id: v.id,
      title: v.title,
      verification: v.verification,
      evidence: ((v.evidence as Obj[] | undefined) ?? []).map((e) => ({ scope: e.scope, platform: e.platform })),
      disabled: v.verification === "unconfigured",
    })),
  }))
  const axisById = new Map(axes.map((a) => [a.id, a]))
  // The color-mode axis is identified by its kind in the data, never by a hard-coded id.
  const colorModeAxis = axes.find((a) => a.kind === "color-mode")
  const COLOR_MODE = colorModeAxis?.id ?? ""
  // Implementation, token-mode and color-mode axes take a value per configuration; context
  // axes (direction, group membership) are set per instance and never selected here.
  const selectable = axes.filter((a) => a.kind === "implementation" || a.kind === "token-mode" || a.kind === "color-mode")

  // The canonical configuration, or the axis defaults when none is named; light color mode.
  const canonical: Selection = (() => {
    if (!configuration) return {}
    const colorMode = colorModeAxis?.values[0]?.id
    if (model.configurations.has(CANONICAL_CONFIGURATION)) {
      const c = resolveConfiguration(model, CANONICAL_CONFIGURATION, colorMode ? { [COLOR_MODE]: colorMode } : {})
      if (c.ok) return Object.fromEntries(c.selection)
    }
    const defaults = Object.fromEntries([...resolveSelection(model.axes, model.configurations, [])].filter(([, v]) => v !== undefined) as [string, string][])
    return colorMode ? { ...defaults, [COLOR_MODE]: colorMode } : defaults
  })()

  // An axis can be previewed with CSS variables only if some code-mapped token depends on it.
  const reachableFromCode = new Set<string>()
  const reach = (t: string) => {
    if (reachableFromCode.has(t)) return
    reachableFromCode.add(t)
    for (const d of graph.get(t) ?? []) reach(d)
  }
  for (const id of cssVariableOf.keys()) reach(id)
  const axisReach = new Map(
    selectable.filter((a) => a.kind === "token-mode").map((a) => {
      const varying = [...tokens.values()].filter((t) => t.axes?.includes(a.id))
      return [a.id, { varyingTokens: varying.length, reachableFromCode: varying.filter((t) => reachableFromCode.has(t.id)).length }]
    }),
  )

  // Declared implementation evidence of the code bindings: implemented mode values, platform
  // choices (for example the primitive) and values declared not represented.
  const codeBindings = input.bindings.filter((b) => b.kind === "binding.code")
  const declared = (value: string) =>
    codeBindings.find((b) => (b.document.modes ?? []).some((m: Obj) => value in (m.values ?? {})) || Object.values(b.document.platform ?? {}).includes(value))?.id
  const notRepresented = (value: string) => codeBindings.find((b) => (b.document.notRepresented ?? []).some((n: Obj) => n.ref === value))?.id

  /** Validates a combination: known selectable axes, known values, no unconfigured placeholders. */
  const validate = (selection: Selection): string[] => {
    const errors: string[] = []
    for (const [axis, value] of Object.entries(selection)) {
      const a = axisById.get(axis)
      if (!a || !selectable.includes(a)) errors.push(`"${axis}" is not a selectable axis`)
      else {
        const v = a.values.find((x) => x.id === value)
        if (!v) errors.push(`"${value}" is not a value of ${a.title}`)
        else if (v.disabled) errors.push(`${a.title} ${v.title} is an unconfigured placeholder`)
      }
    }
    return errors
  }

  const session = (overrides: Selection = {}) => {
    const errors = validate(overrides)
    if (errors.length) throw new Error(errors.join("; "))
    const selection = new Map(Object.entries({ ...canonical, ...overrides }))
    const resolver = createResolver(model, selection)
    const cache = new Map<string, TokenResolution>()
    const resolve = (id: string): TokenResolution => {
      const hit = cache.get(id)
      if (hit) return hit
      const r = resolver.resolve(id)
      const out: TokenResolution =
        r.status === "resolved"
          ? { status: "resolved", value: serializeResolved(r.value), css: cssValue(r.value as ResolvedValue), dependencies: r.dependencies }
          : { status: "unresolved", diagnostics: r.diagnostics }
      cache.set(id, out)
      return out
    }

    /** The complete resolution path: each selected variant, alias and derivation down to literals. */
    const path = (id: string, outer: ReadonlySet<string> = new Set()): PathStep[] => {
      const steps: PathStep[] = []
      const seen = new Set<string>(outer)
      let current: string | undefined = id
      while (current) {
        if (seen.has(current)) break
        seen.add(current)
        const token = tokens.get(current)
        if (!token) {
          steps.push({ token: current, kind: "unresolved", definition: null, references: [], value: null, diagnostics: [{ code: "SG-E001", tokenId: current, message: `Unknown token "${current}".` }] })
          break
        }
        const sel = selectVariant(token, selection)
        const r = resolve(current)
        const value = r.status === "resolved" ? r.value : null
        if ("diagnostic" in sel) {
          steps.push({ token: current, kind: "unresolved", definition: null, references: [], value: null, diagnostics: [sel.diagnostic] })
          break
        }
        const v = sel.value as Obj
        const kind = "alias" in v ? "alias" : "derive" in v ? "derive" : "literal"
        steps.push({
          token: current,
          ...(sel.axis ? { axis: sel.axis, axisValue: sel.axisValue } : {}),
          kind,
          definition: v,
          references: directReferences({ ...token, value: v, values: undefined, axes: undefined } as Token),
          value,
          ...(r.status === "unresolved" ? { diagnostics: r.diagnostics } : {}),
        })
        if (kind === "derive") steps.at(-1)!.branches = steps.at(-1)!.references.map((ref) => path(ref, seen))
        current = kind === "alias" ? (v.alias as string) : undefined
      }
      return steps
    }

    /** CSS variables for the preview container, from authorized code mappings only. */
    const previewVariables = () => {
      const variables: Record<string, string> = {}
      const unresolved: { token: string; variable: string; diagnostics: EvaluationDiagnostic[] }[] = []
      for (const [token, variable] of [...cssVariableOf].sort()) {
        const r = resolve(token)
        if (r.status === "resolved" && r.css) variables[variable] = r.css
        else if (r.status === "unresolved") unresolved.push({ token, variable, diagnostics: r.diagnostics })
      }
      return { variables, unresolved }
    }

    const status = (): CombinationStatus => {
      const results = summaries.map((t) => resolve(t.id))
      const failed = results.filter((r): r is Extract<TokenResolution, { status: "unresolved" }> => r.status === "unresolved")
      const changed = selectable.filter((a) => selection.get(a.id) !== canonical[a.id])
      const differing = changed
        .filter((a) => a.kind === "token-mode")
        .map((a) => ({ axis: a.id, value: selection.get(a.id)!, ...axisReach.get(a.id)!, previewable: axisReach.get(a.id)!.reachableFromCode > 0 }))
      const isCanonical = changed.length === 0
      const support = changed.map((a) => {
        const value = selection.get(a.id)!
        const no = notRepresented(value)
        const yes = declared(value)
        return no ? { axis: a.id, value, evidence: "not-represented" as const, binding: no } : yes ? { axis: a.id, value, evidence: "declared" as const, binding: yes } : { axis: a.id, value, evidence: "none" as const }
      })
      return {
        resolution: { status: failed.length ? "unresolved" : "resolved", resolved: results.length - failed.length, unresolved: failed.length, diagnostics: failed.flatMap((f) => f.diagnostics).slice(0, 20) },
        implementation: isCanonical
          ? { status: "supported", axes: [], basis: "Static parity of the installed implementation exists for the canonical configuration." }
          : support.some((x) => x.evidence === "not-represented")
            ? { status: "not-supported", axes: support, basis: "A code binding declares a selected value not represented." }
            : support.every((x) => x.evidence === "declared")
              ? { status: "supported", axes: support, basis: "Code bindings declare every changed value as implemented." }
              : { status: "not-established", axes: support, basis: "No declared evidence covers every changed value; support is unknown, not absent." },
        tokenPreview: {
          status: isCanonical ? "canonical" : differing.every((d) => d.previewable) ? "available" : differing.some((d) => d.previewable) ? "partial" : "unavailable",
          differing,
        },
        staticParity: isCanonical
          ? { status: "canonical-configuration-only", basis: "Static token-value parity against globals.css exists for the canonical configuration only." }
          : { status: "none", basis: "No static evidence exists for this combination; it is never inferred from individual axis values." },
        runtime: { status: "pending", basis: "Runtime verification in browsers is pending (Step 7)." },
      }
    }

    return { selection: Object.fromEntries(selection), resolve, path, previewVariables, status }
  }

  const search = (q: { query?: string; tokenSet?: string; type?: string; namespace?: string } = {}) => {
    const query = q.query?.trim().toLowerCase()
    return summaries.filter(
      (t) => (!query || t.id.includes(query)) && (!q.tokenSet || t.tokenSet === q.tokenSet) && (!q.type || t.type === q.type) && (!q.namespace || t.namespace === q.namespace),
    )
  }

  const relations = (id: string, overrides: Selection = {}) => {
    const selection = new Map(Object.entries({ ...canonical, ...overrides }))
    const token = tokens.get(id)
    const dependents = transitiveDependents(id)
    const impact = new Set([id, ...dependents])
    return {
      directDependencies: token ? directReferences(token, selection) : [],
      transitiveDependencies: token ? dependenciesOf(model, id, selection) : [],
      directDependents: [...(reverse.get(id) ?? [])].sort(),
      transitiveDependents: dependents,
      componentBindings: consumers.componentBindings.filter((b) => impact.has(b.token)).sort((a, b) => (a.binding < b.binding ? -1 : 1)),
      cssVariables: [...impact].filter((t) => cssVariableOf.has(t)).sort().map((t) => ({ token: t, variable: cssVariableOf.get(t)! })),
    }
  }

  const details = (id: string) => {
    const t = tokens.get(id)
    if (!t) return undefined
    const set = setOf.get(id)!
    return {
      id,
      type: t.type,
      tier: t.tier,
      axes: t.axes ?? [],
      definition: (t.values ?? t.value) as unknown,
      tokenSet: { id: set.id as string, title: set.title as string },
      license: t.license ? { spdx: t.license.spdx, level: "token" as const } : { spdx: set.license.spdx as string, level: "token-set" as const },
      provenance: (t.provenance ?? set.provenance) as unknown,
      cssVariable: cssVariableOf.get(id),
    }
  }

  /** Whether a selection uses the dark color-mode value (by the value's title in the data). */
  const isDark = (selection: Selection) => colorModeAxis?.values.find((v) => v.id === selection[COLOR_MODE])?.title.toLowerCase() === "dark"

  return {
    isDark,
    tokens: summaries,
    tokenSets: [...new Map(summaries.map((t) => [t.tokenSet, t.tokenSetTitle]))].map(([id, title]) => ({ id, title })),
    types: [...new Set(summaries.map((t) => t.type))].sort(),
    namespaces: [...new Set(summaries.map((t) => t.namespace))].sort(),
    axes,
    canonical,
    validate,
    session,
    search,
    relations,
    details,
  }
}

export type Explorer = ReturnType<typeof createExplorer>
