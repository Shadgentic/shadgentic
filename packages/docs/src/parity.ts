// Sanitizes static parity evidence into publishable summaries. Fields are allowlisted: scope,
// assumptions, denominators, result counts, exclusions and per part·property groups. Examples,
// platform identifiers, raw values and deltas never pass.

import type { ParityInput, ParitySummary } from "./dataset.ts"

/**
 * Static parity evaluated on demand. Generation asks only for the component–binding pairs its
 * output publishes, so unauthorized output performs no parity work; validation still covers
 * every document.
 */
export interface ParityProvider {
  /** Whether a parity engine exists for this component and binding. */
  supports(component: string, binding: string): boolean
  /** The engine's report for this pair. Throws when it cannot be evaluated. */
  evaluate(component: string, binding: string): ParityInput["report"]
}

export const isParityProvider = (p: unknown): p is ParityProvider => !!p && typeof (p as ParityProvider).evaluate === "function"

type Obj = Record<string, any>

const scalars = (o: unknown) =>
  Object.fromEntries(Object.entries((o ?? {}) as Obj).filter(([, v]) => ["string", "number", "boolean"].includes(typeof v))) as ParitySummary["coverage"]
const counts = (o: unknown) => Object.fromEntries(Object.entries((o ?? {}) as Obj).filter(([, v]) => typeof v === "number")) as ParitySummary["value"]
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [])

export function summarizeParity(input: ParityInput, platform: ParitySummary["platform"]): ParitySummary {
  const r = input.report as Obj
  return {
    component: input.component,
    binding: input.binding,
    platform,
    reportVersion: Number(r.reportVersion),
    scope: String(r.scope ?? ""),
    assumptions: strings(r.assumptions),
    coverage: scalars(r.coverage),
    evidence: scalars(r.snapshot),
    value: counts(r.value),
    dependency: counts(r.dependency),
    categories: Object.fromEntries(Object.entries((r.categories ?? {}) as Obj).filter(([, v]) => typeof v === "string")),
    exclusions: {
      deferred: ((r.deferred ?? []) as Obj[]).map((d) => ({ context: String(d.context), note: String(d.note) })),
      unrepresented: strings(r.unrepresentedClasses),
      unsupported: strings(r.unsupportedSelectors),
      anatomyProblems: Array.isArray(r.anatomy?.problems) ? r.anatomy.problems.length : 0,
    },
    groups: ((r.issues ?? []) as Obj[]).map((i) => ({
      part: String(i.part),
      property: String(i.property),
      ...(typeof i.contract === "string" ? { token: i.contract } : {}),
      value: String(i.value),
      ...(typeof i.dependency === "string" ? { dependency: i.dependency } : {}),
      ...(typeof i.side === "string" ? { side: i.side } : {}),
      assignments: Number(i.assignments),
    })),
    ...(r.observationScope && typeof r.observationScope === "object"
      ? {
          observation: {
            complete: r.observationScope.coverage?.complete === true,
            dimensions: ((r.observationScope.dimensions ?? []) as Obj[]).map((d) => ({ kind: String(d.kind), id: String(d.id), classification: String(d.classification) })),
          },
        }
      : {}),
    ...(r.representative && typeof r.representative === "object"
      ? {
          representative: {
            coverage: String(r.representative.coverage),
            results: ((r.representative.values ?? []) as Obj[]).reduce<Record<string, number>>((n, v) => ((n[String(v.status)] = (n[String(v.status)] ?? 0) + 1), n), {}),
          },
        }
      : {}),
  }
}

/** Evidence availability of a report: incomplete when its observation scope or snapshot says so. */
export function availabilityOf(report: Obj): { availability: "available" | "incomplete"; reason: string } {
  const scope = report.observationScope?.coverage
  if (scope && scope.complete !== true) return { availability: "incomplete", reason: ((scope.incomplete ?? []) as string[]).join("; ") || "observation coverage is incomplete" }
  if (report.snapshot && report.snapshot.cartesian === false) return { availability: "incomplete", reason: "the snapshot is not the complete variant product" }
  // No enumerated comparison: only representative values were checked (a continuous prop).
  if (report.representative && report.coverage?.comparisons === 0) return { availability: "incomplete", reason: "only representative values were checked; the prop is not enumerable" }
  return { availability: "available", reason: "static evidence from the parity engine" }
}
