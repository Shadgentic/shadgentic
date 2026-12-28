// Fail-closed public projections (docs/specs/publication.md). Only explicitly allowlisted
// paths are copied; everything else is dropped. A projection is sanitized data, not
// authorization to publish it.

import allowlistsJson from "../publication/allowlists.json" with { type: "json" }
import { escapePointerToken, type JsonValue } from "./json.ts"
import { isForbiddenPublicKey } from "./privacy.ts"

export interface PublicationAllowlists {
  vocabulary: string
  version: string
  kinds: Record<string, { include: string[]; exclude: string[] }>
}

export const publicationAllowlists = allowlistsJson as PublicationAllowlists

declare const publicBrand: unique symbol
/** A sanitized projection. Only `projectPublic` creates these. */
export type PublicProjection = {
  readonly kind: string
  readonly id: string
  readonly document: { readonly [key: string]: JsonValue }
  readonly [publicBrand]: true
}

export type ProjectionResult =
  | { ok: true; projection: PublicProjection }
  | { ok: false; reason: "unknown-kind" | "forbidden-key"; pointers: string[] }

// Runtime registry so a forged object with the right shape is still rejected downstream.
const issued = new WeakSet<object>()

export function isPublicProjection(value: unknown): value is PublicProjection {
  return typeof value === "object" && value !== null && issued.has(value)
}

/** Projects `doc` through the allowlist for its kind. Unknown kinds are refused (fail closed). */
export function projectPublic(doc: { [key: string]: JsonValue }, allowlists: PublicationAllowlists = publicationAllowlists): ProjectionResult {
  const kind = typeof doc.kind === "string" ? doc.kind : ""
  const list = Object.hasOwn(allowlists.kinds, kind) ? allowlists.kinds[kind] : undefined
  if (!list) return { ok: false, reason: "unknown-kind", pointers: [] }

  const out: { [key: string]: JsonValue } = {}
  for (const pattern of list.include) {
    for (const [segments, value] of matches(doc, parse(pattern))) setAt(out, segments, structuredClone(value), doc)
  }

  const forbidden: string[] = []
  const scan = (node: JsonValue, pointer: string, parentKey: string | undefined) => {
    if (Array.isArray(node)) node.forEach((v, i) => scan(v, `${pointer}/${i}`, parentKey))
    else if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        if (isForbiddenPublicKey(k, parentKey)) forbidden.push(`${pointer}/${escapePointerToken(k)}`)
        scan(v, `${pointer}/${escapePointerToken(k)}`, k)
      }
    }
  }
  scan(out, "", undefined)
  if (forbidden.length) return { ok: false, reason: "forbidden-key", pointers: forbidden }

  const projection = Object.freeze({ kind, id: String(doc.id ?? ""), document: out }) as unknown as PublicProjection
  issued.add(projection)
  return { ok: true, projection }
}

function parse(pattern: string): string[] {
  if (!pattern.startsWith("/")) throw new Error(`Allowlist path "${pattern}" must start with "/".`)
  const segments = pattern.slice(1).split("/").map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"))
  if (segments.includes("**")) throw new Error(`Recursive wildcards are not allowed: "${pattern}".`)
  return segments
}

/** All concrete matches of a pattern; `*` matches one array index or object key. */
function matches(node: JsonValue, pattern: string[], at: (string | number)[] = []): [(string | number)[], JsonValue][] {
  if (pattern.length === 0) return [[at, node]]
  const [head, ...rest] = pattern as [string, ...string[]]
  if (Array.isArray(node)) {
    // An empty array on an allowlisted path stays an empty array (no item to copy).
    if (head === "*") return node.length ? node.flatMap((v, i) => matches(v, rest, [...at, i])) : [[at, []]]
    return /^(0|[1-9]\d*)$/.test(head) && Number(head) < node.length ? matches(node[Number(head)]!, rest, [...at, Number(head)]) : []
  }
  if (node && typeof node === "object") {
    if (head === "*") return Object.keys(node).flatMap((k) => matches(node[k]!, rest, [...at, k]))
    return Object.hasOwn(node, head) ? matches(node[head]!, rest, [...at, head]) : []
  }
  return []
}

/** Writes `value` at `segments`, creating containers shaped like the source (arrays stay arrays). */
function setAt(out: { [key: string]: JsonValue }, segments: (string | number)[], value: JsonValue, source: JsonValue) {
  let node: JsonValue = out
  let src: JsonValue = source
  segments.forEach((seg, i) => {
    const last = i === segments.length - 1
    const srcChild: JsonValue = Array.isArray(src) ? src[seg as number]! : (src as { [key: string]: JsonValue })[seg as string]!
    const container = node as { [key: string]: JsonValue } & JsonValue[]
    if (last) {
      define(container, seg, value)
      return
    }
    let child = Array.isArray(container) ? container[seg as number] : Object.hasOwn(container, seg) ? container[seg as string] : undefined
    if (child === undefined) {
      child = Array.isArray(srcChild) ? [] : {}
      define(container, seg, child)
    }
    node = child
    src = srcChild
  })
}

function define(container: object, key: string | number, value: JsonValue) {
  // Own data property; never triggers inherited setters.
  Object.defineProperty(container, key, { value, enumerable: true, writable: true, configurable: true })
}
