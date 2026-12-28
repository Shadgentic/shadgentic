// Token dependency graphs and impact analysis. Deterministic: every list is sorted.

import type { Component, FigmaBinding, CodeBinding } from "@shadgentic/contracts"
import type { Token, TokenModel } from "./model.ts"

function referencesIn(node: unknown, out: Set<string>) {
  if (Array.isArray(node)) node.forEach((n) => referencesIn(n, out))
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if ((k === "alias" || k === "ref") && typeof v === "string") out.add(v)
      else referencesIn(v, out)
    }
  }
}

/**
 * Direct references of a token. With a selection, only the selected variant counts; without
 * one, all variants count (configuration-independent, conservative).
 */
export function directReferences(token: Token, selection?: ReadonlyMap<string, string>): string[] {
  const out = new Set<string>()
  if (token.value) referencesIn(token.value, out)
  else {
    const axis = token.axes?.[0]
    const chosen = selection && axis ? token.values?.filter((v) => v.select[axis] === selection.get(axis)) : token.values
    referencesIn(chosen?.map((v) => v.value), out)
  }
  return [...out].sort()
}

export function dependencyGraph(model: TokenModel, selection?: ReadonlyMap<string, string>): Map<string, string[]> {
  return new Map([...model.tokens.keys()].sort().map((id) => [id, directReferences(model.tokens.get(id)!, selection)]))
}

/** Every token `id` depends on, transitively. */
export function dependenciesOf(model: TokenModel, id: string, selection?: ReadonlyMap<string, string>): string[] {
  const graph = dependencyGraph(model, selection)
  const seen = new Set<string>()
  const visit = (t: string) => {
    for (const d of graph.get(t) ?? []) if (!seen.has(d)) seen.add(d), visit(d)
  }
  visit(id)
  seen.delete(id)
  return [...seen].sort()
}

export interface Consumers {
  componentBindings: { component: string; binding: string; token: string }[]
  platformMappings: { binding: string; platformName: string; token: string }[]
}

/** Collects token consumers from component contracts and platform bindings. */
export function consumersFrom(
  components: readonly Component.ShadgenticComponentContract[],
  bindings: readonly (FigmaBinding.ShadgenticFigmaBinding | CodeBinding.ShadgenticCodeBinding)[],
): Consumers {
  const componentBindings = components.flatMap((c) =>
    (c.tokenBindings ?? []).filter((b) => b.token !== undefined).map((b) => ({ component: c.id, binding: b.id, token: b.token! })),
  )
  const platformMappings = bindings.flatMap((b) =>
    b.kind === "binding.figma"
      ? ((b as FigmaBinding.ShadgenticFigmaBinding).variables ?? []).map((v) => ({ binding: b.id, platformName: `${v.collection}/${v.name}`, token: v.token }))
      : ((b as CodeBinding.ShadgenticCodeBinding).tokens ?? []).map((t) => ({ binding: b.id, platformName: t.token, token: t.token })),
  )
  return { componentBindings, platformMappings }
}

export interface Impact {
  tokens: string[]
  componentBindings: Consumers["componentBindings"]
  platformMappings: Consumers["platformMappings"]
}

/**
 * Everything affected by a change to `id`: dependent tokens across all configurations
 * (conservative), and the component bindings and platform mappings of `id` and its dependents.
 */
export function impactOf(model: TokenModel, id: string, consumers: Consumers = { componentBindings: [], platformMappings: [] }): Impact {
  const reverse = new Map<string, string[]>()
  for (const [t, deps] of dependencyGraph(model)) for (const d of deps) reverse.set(d, [...(reverse.get(d) ?? []), t])
  const affected = new Set<string>()
  const visit = (t: string) => {
    for (const r of reverse.get(t) ?? []) if (!affected.has(r)) affected.add(r), visit(r)
  }
  visit(id)
  affected.delete(id)
  const touched = new Set([id, ...affected])
  const key = (o: object) => JSON.stringify(Object.values(o))
  const sortBy = <T extends object>(l: T[]) => [...l].sort((a, b) => (key(a) < key(b) ? -1 : 1))
  return {
    tokens: [...affected].sort(),
    componentBindings: sortBy(consumers.componentBindings.filter((c) => touched.has(c.token))),
    platformMappings: sortBy(consumers.platformMappings.filter((p) => touched.has(p.token))),
  }
}
