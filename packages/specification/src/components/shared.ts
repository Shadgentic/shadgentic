// Shared plumbing for component parity adapters (Step 6b): loading a component's specification
// inputs, the code parity report over the shared code core, and the Figma parity report over the
// shared Figma core. Component files hold only what is component-specific: class lists, compared
// properties, primitive behavior and Figma layout rules.

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { extractCvaConfigs } from "@shadgentic/upstream"
import { loadFigmaState } from "../bootstrap.ts"
import type { CodeState } from "../code/cascade.ts"
import { codeTools, type ComponentCode, type ElementSpec, type EvaluationStats } from "../code/component-code.ts"
import type { Evaluated } from "../code/values.ts"
import { cascadeTranslation, type Flag } from "../code/translation.ts"
import { sha256 } from "../evidence-cache.ts"
import { evaluateCodeParity, type ParityStats } from "../parity/code-parity.ts"
import type { CanonicalAssignment, EnumerationScope } from "../parity/enumeration.ts"
import { isProblem } from "../parity/figma/anatomy.ts"
import { evaluateFigmaParity, type FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { snapshotFileName } from "../parity/figma/normalize.ts"
import { observationScope } from "../parity/figma/scope.ts"
import type { Snapshot } from "@shadgentic/tokens"

type Obj = Record<string, any>

export interface ComponentInputs {
  configuration: Obj
  tokenSets: Obj[]
  component: Obj
  codeBinding: Obj
  figmaBinding: Obj
  variables: Snapshot
  snapshot: Obj
  snapshotDigest: string
  /** Every Figma component set of the component (binding entries in order), with its snapshot. */
  sets: { entry: Obj; snapshot: Obj; snapshotDigest: string }[]
}

/** Reads a specification-relative JSON document. */
export type JsonReader = (path: string) => any
/** Parses every read afresh (callers outside a provider). */
const freshReader = (root: string): JsonReader => (p) => JSON.parse(readFileSync(join(root, p), "utf8"))

/**
 * The specification files a component's parity engines read. `root` is the specification package.
 * `json` defaults to a fresh parse of each file; a provider passes its evidence context's reader,
 * which parses each document once per provider and shares it, frozen, between components.
 */
/** The recorded Figma state, built once per reader, so components evaluated with one provider share it. */
const figmaStates = new WeakMap<JsonReader, Snapshot>()
const figmaState = (root: string, json: JsonReader) => {
  let state = figmaStates.get(json)
  if (!state) figmaStates.set(json, (state = Object.freeze(loadFigmaState(root))))
  return state
}

export function loadComponentInputs(root: string, name: string, json: JsonReader = freshReader(root)): ComponentInputs {
  const component = json(`contracts/components/${name}.json`)
  const figmaBinding = json("bindings/figma/shadgentic-library.json")
  const sets = ((figmaBinding.components ?? []) as Obj[])
    .filter((c) => c.use.contract === component.id)
    .map((entry) => {
      const file = `evidence/figma/components/${snapshotFileName(entry.set.name)}`
      return { entry, snapshot: json(file), snapshotDigest: sha256(readFileSync(join(root, file))) }
    })
  if (!sets.length) throw new Error(`${component.id}: no Figma component set in the binding.`)
  return {
    configuration: json("contracts/configurations/shadgentic.json"),
    tokenSets: readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`)),
    component,
    codeBinding: json("bindings/code/website.json"),
    figmaBinding,
    // The recorded Figma state: the capture with the values and variables agreed since.
    variables: figmaState(root, json),
    snapshot: sets[0]!.snapshot,
    snapshotDigest: sets[0]!.snapshotDigest,
    sets,
  }
}

/** The specification files a component's code parity engine reads (no Figma set needed). */
export function loadCodeInputs(root: string, name: string, json: JsonReader = freshReader(root)): Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding"> {
  return {
    configuration: json("contracts/configurations/shadgentic.json"),
    tokenSets: readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`)),
    component: json(`contracts/components/${name}.json`),
    codeBinding: json("bindings/code/website.json"),
  }
}

/** The class list of a component whose root renders `className={cn("<classes>", className)}`, read statically from the pinned source. */
export function staticClasses(source: string, file: string): string[] {
  const matches = [...source.matchAll(/cn\(\s*"([^"]+)"\s*,\s*className\s*\)/g)]
  if (matches.length !== 1) throw new Error(`${file}: expected exactly one cn("…", className) class list, found ${matches.length}.`)
  return matches[0]![1]!.split(/\s+/).filter(Boolean)
}

/**
 * Every string literal of the `cn(…)` class call of the `nth` element with `data-slot="<slot>"`
 * (multi-part modules such as field.tsx, whose elements pass several literals to cn).
 */
export function slotLiterals(source: string, file: string, slot: string, nth = 0): string[] {
  let at = -1
  for (let i = 0; i <= nth; i++) at = source.indexOf(`data-slot="${slot}"`, at + 1)
  if (at < 0) throw new Error(`${file}: no element ${nth} with data-slot="${slot}".`)
  const call = /className(?:=\{|: )cn\(/.exec(source.slice(at))
  if (!call) throw new Error(`${file}: data-slot="${slot}" has no cn(…) class list.`)
  let depth = 0
  const start = at + call.index + call[0].length - 1
  let end = start
  for (; end < source.length; end++) {
    if (source[end] === "(") depth++
    else if (source[end] === ")" && --depth === 0) break
  }
  return [...source.slice(start, end).matchAll(/"([^"]+)"/g)].flatMap((m) => m[1]!.split(/\s+/).filter(Boolean))
}

/** A cva() definition read statically from a pinned source, built with the installed cva and cn. */
export function cvaOf(repo: string, file: string, name: string) {
  const config = extractCvaConfigs(file, readFileSync(join(repo, file), "utf8"))?.find((c) => c.name === name)
  if (!config) throw new Error(`${file}: ${name} cannot be read statically.`)
  const { cva, cn } = codeTools(repo)
  const build = cva(config.base, { variants: config.variants, defaultVariants: config.defaultVariants }) as (o: Record<string, string>) => string
  return { build: (o: Record<string, string>) => cn(build(o)).split(/\s+/).filter(Boolean), cn: (...c: string[]) => cn(...c).split(/\s+/).filter(Boolean), variants: config.variants as Record<string, Record<string, string>> }
}

export interface CodeAdapterSpec {
  properties: [string, string][]
  labels: { noParts: string; noStates: string }
  /** Class list of an assignment (cva variants, or a static list). */
  classes: (a: CanonicalAssignment) => readonly string[]
  /** Flags from primitive behavior: [variable, value, flag]. */
  extraFlags?: [string, unknown, Flag][]
  /** Flags the binding and adapter must derive, sorted. */
  expectedFlags: string[]
  /** Multi-element components: the rendered element tree of an assignment (parts are its elements). */
  tree?: (a: CanonicalAssignment) => ElementSpec
  /** With a tree: parts are cascade flags (data-icon slots, as in Badge) while attribute states are tree attributes. */
  partsAsFlags?: boolean
  /** Whether a compared property applies in an assignment (an absent part, a gap without two items); default all. */
  applies?: (a: CanonicalAssignment, part: string, property: string) => boolean
}

export interface CodeReportMeta {
  scope: string
  assumptions: string[]
  deferred: { context: string; note: string }[]
  /** Properties that are compared although the contract binds no token (both sides reported). */
  notes?: string[]
  /** The enumeration scope the report describes; a contract or binding change that alters it fails. */
  expectedScope: { fixedContexts: string[][]; assumedPresent: string[] }
  /** Representative scenarios for values the enumeration cannot cover (a continuous prop). */
  representative?: Record<string, unknown>
  /** Enum props held at one value in the enumeration (with the reason); scenarios cover their other values. */
  fixedProps?: { id: string; value: string; reason: string }[]
  /** Mapped optional parts held present in the enumeration (with the reason); an independence test covers their absence. */
  fixedParts?: { id: string; reason: string }[]
}

const COLOR_MODE = "sg.config.axis.color-mode"

/**
 * Sees every element tree the code parity evaluates, with its state and the values read from it
 * (scripts/browser-cases.ts collects them for the browser check, OI-014). Unset, nothing changes.
 */
export const codeTreeObserver: { observe?: (component: string, tree: ElementSpec, state: CodeState, values: ReadonlyMap<string, Evaluated | undefined>, media: readonly string[], composition: boolean) => void } = {}

/** Static code parity report (reportVersion 1, the code parity core payload: no impact). */
export function codeParityReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ComponentCode, spec: CodeAdapterSpec, meta: CodeReportMeta, options: { memoize?: boolean; stats?: ParityStats } = {}) {
  const r = evaluateCodeParity(
    { component: input.component, configuration: input.configuration, tokenSets: input.tokenSets, codeBinding: input.codeBinding },
    (scope: EnumerationScope) => {
      const t = cascadeTranslation(input.component, input.codeBinding, scope, spec.extraFlags, { structuralParts: Boolean(spec.tree) && !spec.partsAsFlags, structuralStates: Boolean(spec.tree) })
      if (JSON.stringify(t.flags) !== JSON.stringify(spec.expectedFlags)) throw new Error(`${input.component.id}: cascade flags ${t.flags.join(", ")}; expected ${spec.expectedFlags.join(", ")}.`)
      const args = (a: CanonicalAssignment) => [spec.classes(a), t.toState(a)] as [readonly string[], CodeState]
      const { tree, applies } = spec
      if (tree) {
        const seen = (a: CanonicalAssignment, values: ReadonlyMap<string, Evaluated | undefined>) => {
          codeTreeObserver.observe?.(input.component.id as string, tree(a), t.toState(a), values, code.viewportMedia, code.composition)
          return values
        }
        return {
          properties: spec.properties,
          labels: spec.labels,
          ...(applies ? { applies } : {}),
          code: (a) => seen(a, code.elements(tree(a), t.toState(a))),
          evaluator(stats?: EvaluationStats) {
            const e = code.elementsEvaluator(stats)
            return (a) => seen(a, e.elements(tree(a), t.toState(a)))
          },
        }
      }
      return {
        properties: spec.properties,
        labels: spec.labels,
        code: (a) => code.properties(...args(a)),
        evaluator(stats?: EvaluationStats) {
          const e = code.evaluator(stats)
          return (a) => e.properties(...args(a))
        },
      }
    },
    { ...options, ...(meta.fixedProps ? { fixedProps: meta.fixedProps } : {}), ...(meta.fixedParts ? { fixedParts: meta.fixedParts } : {}) },
  )
  const { scope } = r
  const actual = { fixedContexts: scope.fixedContexts.map((f) => [f.axis, f.value]), assumedPresent: scope.assumedPresent }
  if (JSON.stringify(actual) !== JSON.stringify(meta.expectedScope)) throw new Error(`${input.component.id} enumeration scope changed: ${JSON.stringify(actual)}.`)
  return {
    reportVersion: 1,
    scope: meta.scope,
    assumptions: meta.assumptions,
    coverage: {
      ...Object.fromEntries(scope.props.map((p) => [`${p.id.replace(/^prop\./, "")}Values`, p.values.length])),
      colorModes: scope.contexts.find((c) => c.axis === COLOR_MODE)!.values.length,
      ...Object.fromEntries(scope.contexts.filter((c) => c.axis !== COLOR_MODE).map((c) => [`${c.axis.replace(/^sg\.config\.axis\./, "")}Values`, c.values.length])),
      partCombinations: scope.partCombinations.length,
      stateCombinations: scope.stateCombinations.length,
      assignments: r.assignments,
      comparisons: r.comparisons,
    },
    value: r.value,
    dependency: r.dependency,
    unsupportedSelectors: code.unsupportedSelectors,
    unrepresentedClasses: code.unrepresentedClasses,
    ...(scope.fixedProps ? { fixedProps: scope.fixedProps } : {}),
    ...(scope.fixedParts ? { fixedParts: scope.fixedParts } : {}),
    deferred: meta.deferred,
    ...(meta.notes ? { notes: meta.notes } : {}),
    ...(meta.representative ? { representative: meta.representative } : {}),
    issues: r.issues,
  }
}

/** Static Figma parity of one component set (the report body; the provider adds its header). */
export function figmaParityReport(input: ComponentInputs, adapter: FigmaParityAdapter) {
  const r = evaluateFigmaParity(
    { component: input.component, configuration: input.configuration, tokenSets: input.tokenSets, figmaBinding: input.figmaBinding, variables: input.variables, sets: input.sets },
    adapter,
  )
  const variants = input.sets.flatMap((x) => x.snapshot.variants as Obj[])
  return {
    observationScope: observationScope(input.component, r.scope, { comparisons: r.comparisons, value: r.value, unsupportedProperties: adapter.unsupported }),
    coverage: { variants: variants.length, colorModes: r.scope.modes.find((m) => m.axis === COLOR_MODE)!.values.length, observations: r.scope.assignments, comparisons: r.comparisons, notApplicable: r.notApplicable },
    value: r.value,
    dependency: r.dependency,
    // Anatomy problems: every resolution that neither uses a layer nor is an expected absence.
    anatomy: {
      variantsChecked: variants.length,
      problems: r.scope.anatomy.flatMap((a) => a.results.filter((x) => isProblem(x.status)).map((x) => ({ part: x.part, status: x.status, variants: x.variants, examples: x.examples }))),
      resolution: r.scope.anatomy,
    },
    issues: r.issues,
  }
}
