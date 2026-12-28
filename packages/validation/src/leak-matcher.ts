// Multi-pattern substring matcher (Aho–Corasick) for leak scanning. It answers exactly what
// `long.some((x) => s.includes(x))` answers, over the same UTF-16 code units JavaScript string
// search uses, in time linear in the scanned string. Deterministic; no I/O.

import { LEAK_SUBSTRING_MIN_LENGTH } from "@shadgentic/contracts"

export interface LeakMatcher {
  /** Whether `s` contains any sensitive string of at least LEAK_SUBSTRING_MIN_LENGTH code units. */
  contains(s: string): boolean
  /** Number of automaton states (diagnostics and benchmarks). */
  readonly states: number
}

/** Builds the automaton over every sensitive string long enough for substring matching. */
export function createLeakMatcher(sensitive: Iterable<string>): LeakMatcher {
  const next: Map<number, number>[] = [new Map()]
  const terminal: boolean[] = [false]
  for (const pattern of sensitive) {
    if (pattern.length < LEAK_SUBSTRING_MIN_LENGTH) continue
    let state = 0
    for (let i = 0; i < pattern.length; i++) {
      const c = pattern.charCodeAt(i)
      let to = next[state]!.get(c)
      if (to === undefined) {
        to = next.length
        next.push(new Map())
        terminal.push(false)
        next[state]!.set(c, to)
      }
      state = to
    }
    terminal[state] = true
  }

  // Failure links in breadth-first order; a state matches if it, or any state on its failure
  // chain, ends a pattern (patterns inside or overlapping other patterns).
  const fail = new Int32Array(next.length)
  const matches = Uint8Array.from(terminal, (t) => (t ? 1 : 0))
  const queue: number[] = [...next[0]!.values()]
  for (let head = 0; head < queue.length; head++) {
    const u = queue[head]!
    for (const [c, v] of next[u]!) {
      let f = fail[u]!
      while (f > 0 && !next[f]!.has(c)) f = fail[f]!
      const target = next[f]!.get(c)
      fail[v] = target !== undefined && target !== v ? target : 0
      if (matches[fail[v]!]) matches[v] = 1
      queue.push(v)
    }
  }

  const empty = next.length === 1
  return {
    states: next.length,
    contains(s: string): boolean {
      if (empty) return false
      let state = 0
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i)
        while (state > 0 && !next[state]!.has(c)) state = fail[state]!
        state = next[state]!.get(c) ?? 0
        if (matches[state]) return true
      }
      return false
    },
  }
}

// One matcher per sensitive-string collection, reused while the collection's contents are
// unchanged. The exact contents are compared on every lookup, so a mutated set never reuses
// a stale automaton.
const cache = new WeakMap<ReadonlySet<string>, { contents: string; matcher: LeakMatcher }>()

export function leakMatcherFor(sensitive: ReadonlySet<string>): LeakMatcher {
  const contents = JSON.stringify([...sensitive])
  const hit = cache.get(sensitive)
  if (hit && hit.contents === contents) return hit.matcher
  const matcher = createLeakMatcher(sensitive)
  cache.set(sensitive, { contents, matcher })
  return matcher
}
