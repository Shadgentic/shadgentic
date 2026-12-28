// The previous leak scan, kept verbatim as an independent reference oracle for findLeaks.

import { escapePointerToken, LEAK_SUBSTRING_MIN_LENGTH, type JsonValue } from "@shadgentic/contracts"
import type { Leak } from "../src/rules/publication.ts"

export function findLeaksOracle(node: JsonValue, sensitive: ReadonlySet<string>, pointer = ""): Leak[] {
  const long = [...sensitive].filter((s) => s.length >= LEAK_SUBSTRING_MIN_LENGTH)
  const out: Leak[] = []
  const check = (s: string, at: string) => {
    if (sensitive.has(s)) out.push({ pointer: at, match: "exact" })
    else if (long.some((x) => s.includes(x))) out.push({ pointer: at, match: "substring" })
  }
  const walk = (n: JsonValue, at: string) => {
    if (typeof n === "string") check(n, at)
    else if (Array.isArray(n)) n.forEach((v, i) => walk(v, `${at}/${i}`))
    else if (n && typeof n === "object") {
      for (const [k, v] of Object.entries(n)) {
        check(k, `${at}/${escapePointerToken(k)}`)
        walk(v, `${at}/${escapePointerToken(k)}`)
      }
    }
  }
  walk(node, pointer)
  return out
}
