// Component preview adapters (ADR S6-18). Specification sections read every fact from the
// documentation dataset; an adapter only says how to render the installed component for values
// the contract defines. Adapters never carry requirements, values, tokens or identifiers, and
// receive nothing but the audience's projected document. A component without an adapter still
// gets its generated sections, with an explicit notice instead of previews.

import type { ReactNode } from "react"

import type { Obj } from "@/lib/docs/types"

export interface PreviewAdapter {
  /** The documented component's slug (content/components). */
  component: string
  /** Live previews over one or two enumerated properties of the contract, for every value it lists. */
  /** `parts`: optional contract parts to show (Studio's "With" choice); none means the default rendering. */
  matrix?: { rows: string; columns?: string; render: (values: Record<string, string>, parts?: readonly string[]) => ReactNode }
  /**
   * Static demonstrations of attribute-driven states, optionally once per value of an enumerated
   * property. Only states the contract defines are shown; interaction states stay live only.
   */
  states?: { across?: string; render: Record<string, (value: string | undefined) => ReactNode> }
  /** A composition showing several parts at once, and the contract parts it shows, in order. */
  anatomy?: { parts: string[]; render: () => ReactNode }
  /** A small sample for the scoped token preview. */
  sample?: () => ReactNode
}

/** The contract values of an enumerated property; an adapter naming anything else is unsupported. */
export function enumValues(component: Obj, prop: string, slug: string): string[] {
  const p = ((component.props ?? []) as Obj[]).find((x) => x.id === prop)
  if (!p || p.type !== "enum" || !Array.isArray(p.values)) throw new Error(`Unsupported preview adapter for "${slug}": ${prop} is not an enumerated property of ${component.id}.`)
  return p.values as string[]
}

/** The parts a composition shows; each must be a part of the contract. */
export function contractParts(component: Obj, parts: readonly string[], slug: string): string[] {
  const known = new Set(((component.parts ?? []) as Obj[]).map((p) => p.id as string))
  const unknown = parts.filter((p) => !known.has(p))
  if (unknown.length) throw new Error(`Unsupported preview adapter for "${slug}": ${unknown.join(", ")} not in ${component.id}.`)
  return [...parts]
}
