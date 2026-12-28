// Canonical JSON (RFC 8785, JSON Canonicalization Scheme) and content digests.
// Specification: docs/specs/canonical-json.md. Pure TypeScript for portability.

import { hasLoneSurrogate, type JsonValue } from "./json.ts"
import { sha256Hex } from "./sha256.ts"

export class CanonicalizationError extends Error {}

/** Serializes `value` per RFC 8785. Throws on non-finite numbers and lone surrogates. */
export function canonicalize(value: JsonValue): string {
  if (value === null) return "null"
  if (typeof value === "boolean") return value ? "true" : "false"
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new CanonicalizationError("Non-finite numbers cannot be canonicalized.")
    // ECMAScript Number-to-String is the JCS number format; -0 serializes as "0".
    return Object.is(value, -0) ? "0" : String(value)
  }
  if (typeof value === "string") return serializeString(value)
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`
  // JCS sorts keys by UTF-16 code units, which is the default JavaScript string order.
  const keys = Object.keys(value).sort()
  return `{${keys.map((k) => `${serializeString(k)}:${canonicalize(value[k]!)}`).join(",")}}`
}

function serializeString(s: string): string {
  if (hasLoneSurrogate(s)) throw new CanonicalizationError("Strings with lone surrogates cannot be canonicalized.")
  // JSON.stringify applies exactly the JCS escaping rules for well-formed strings.
  return JSON.stringify(s)
}

/** SHA-256 of the UTF-8 encoding of the canonical form, as `sha256:<hex>`. */
export function digest(value: JsonValue): string {
  return `sha256:${sha256Hex(new TextEncoder().encode(canonicalize(value)))}`
}
