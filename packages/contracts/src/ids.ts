// Shadgentic identifier grammar (ADR 0001 §4). Mirrors common.schema.json#/$defs/sgId.

export const SG_ID_PATTERN = /^sg(\.[a-z0-9]+(-[a-z0-9]+)*)+$/

export type IdNamespace = "token" | "tokenset" | "component" | "pattern" | "config" | "binding"

export function isSgId(value: string): boolean {
  return value.length <= 200 && SG_ID_PATTERN.test(value)
}

/** Returns the namespace segment (`sg.<namespace>.…`) or undefined for malformed ids. */
export function idNamespace(id: string): string | undefined {
  return isSgId(id) ? id.split(".")[1] : undefined
}
