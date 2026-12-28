// Indexes configuration and token-set documents for resolution. Inputs are expected to have
// passed @shadgentic/validation; duplicates are reported, never merged silently.

import type { Configuration, TokenSet } from "@shadgentic/contracts"

export type ConfigurationDoc = Configuration.ShadgenticConfigurationContract
export type TokenSetDoc = TokenSet.ShadgenticTokenSetContract
export type Axis = ConfigurationDoc["axes"][number]
export type NamedConfiguration = NonNullable<ConfigurationDoc["configurations"]>[number]
export type Token = TokenSetDoc["tokens"][number]
export type TokenValue = NonNullable<Token["value"]>

export interface TokenModel {
  axes: ReadonlyMap<string, Axis>
  /** Axis value id to axis id. */
  axisOfValue: ReadonlyMap<string, string>
  configurations: ReadonlyMap<string, NamedConfiguration>
  tokens: ReadonlyMap<string, Token>
  /** Ids defined more than once; the first definition is kept and the model is not trustworthy. */
  duplicates: readonly string[]
}

export function buildModel(configurations: readonly ConfigurationDoc[], tokenSets: readonly TokenSetDoc[]): TokenModel {
  const axes = new Map<string, Axis>()
  const axisOfValue = new Map<string, string>()
  const named = new Map<string, NamedConfiguration>()
  const tokens = new Map<string, Token>()
  const duplicates = new Set<string>()
  const add = <T>(map: Map<string, T>, id: string, value: T) => (map.has(id) ? duplicates.add(id) : map.set(id, value))
  for (const doc of configurations) {
    for (const axis of doc.axes) {
      add(axes, axis.id, axis)
      for (const v of axis.values) add(axisOfValue, v.id, axis.id)
    }
    for (const c of doc.configurations ?? []) add(named, c.id, c)
  }
  for (const set of tokenSets) for (const t of set.tokens) add(tokens, t.id, t)
  return { axes, axisOfValue, configurations: named, tokens, duplicates: [...duplicates].sort() }
}
