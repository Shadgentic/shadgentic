// Configuration resolution (docs/specs/configuration-resolution.md): a configuration's own
// selection, then the nearest ancestor's through `extends`, then the axis default. This is the
// single implementation; @shadgentic/validation uses it too.

import type { EvaluationDiagnostic } from "./diagnostics.ts"
import type { Axis, NamedConfiguration } from "./model.ts"

/** Axis kinds a configuration selects. Color mode and context axes are runtime inputs. */
export const SELECTABLE_AXIS_KINDS: ReadonlySet<string> = new Set(["implementation", "token-mode"])

export type Chain =
  | { error?: undefined; ids: string[] }
  | { error: "unknown"; ids: string[]; missing: string }
  | { error: "cycle"; ids: string[] }

/** Configuration ids from `id` up to its root ancestor (leaf first). */
export function extendsChain(configurations: ReadonlyMap<string, Pick<NamedConfiguration, "extends">>, id: string): Chain {
  const ids: string[] = []
  let current: string | undefined = id
  while (current !== undefined) {
    if (ids.includes(current)) return { error: "cycle", ids: [...ids, current] }
    const entry = configurations.get(current)
    if (!entry) return { error: "unknown", ids, missing: current }
    ids.push(current)
    current = entry.extends
  }
  return { ids }
}

/** Effective selection of every selectable axis for a valid chain; undefined when nothing applies. */
export function resolveSelection(
  axes: ReadonlyMap<string, Pick<Axis, "kind" | "default">>,
  configurations: ReadonlyMap<string, Pick<NamedConfiguration, "select">>,
  chainLeafFirst: readonly string[],
): Map<string, string | undefined> {
  const resolved = new Map<string, string | undefined>()
  for (const [axisId, axis] of axes) {
    if (!SELECTABLE_AXIS_KINDS.has(axis.kind)) continue
    let value: string | undefined
    for (const id of chainLeafFirst) {
      value = configurations.get(id)!.select[axisId]
      if (value !== undefined) break
    }
    resolved.set(axisId, value ?? axis.default)
  }
  return resolved
}

export interface RuntimeSelection {
  /** Values for color-mode and context axes, which configurations never select. */
  [axisId: string]: string
}

export type ResolvedConfiguration =
  | { ok: true; id: string; selection: ReadonlyMap<string, string> }
  | { ok: false; id: string; diagnostics: EvaluationDiagnostic[] }

/** Resolves a named configuration plus runtime axis values into one complete selection. */
export function resolveConfiguration(
  model: { axes: ReadonlyMap<string, Axis>; axisOfValue: ReadonlyMap<string, string>; configurations: ReadonlyMap<string, NamedConfiguration> },
  id: string,
  runtime: RuntimeSelection = {},
): ResolvedConfiguration {
  const fail = (message: string): ResolvedConfiguration => ({ ok: false, id, diagnostics: [{ code: "SG-E011", message }] })
  const chain = extendsChain(model.configurations, id)
  if (chain.error === "unknown") return fail(`Configuration "${chain.missing}" is unknown.`)
  if (chain.error === "cycle") return fail(`Extends chain contains a cycle: ${chain.ids.join(" -> ")}.`)
  const selection = new Map<string, string>()
  for (const [axisId, value] of resolveSelection(model.axes, model.configurations, chain.ids)) {
    if (value === undefined) return fail(`Axis "${axisId}" has no selection and no default.`)
    selection.set(axisId, value)
  }
  for (const [axisId, value] of Object.entries(runtime)) {
    const axis = model.axes.get(axisId)
    if (!axis) return fail(`Runtime axis "${axisId}" is unknown.`)
    if (SELECTABLE_AXIS_KINDS.has(axis.kind)) return fail(`Axis "${axisId}" is selected by the configuration, not at runtime.`)
    if (model.axisOfValue.get(value) !== axisId) return fail(`"${value}" is not a value of axis "${axisId}".`)
    selection.set(axisId, value)
  }
  return { ok: true, id, selection }
}
