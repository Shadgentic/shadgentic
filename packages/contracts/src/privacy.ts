// Privacy primitives shared by validation and publication. Pure TypeScript.

/** Keys never published anywhere, whatever an allowlist says. */
export const FORBIDDEN_PUBLIC_KEYS: ReadonlySet<string> = new Set(["private", "approval", "publication"])

/**
 * Whether `key` may not appear in public output under a parent object named `parentKey`.
 * Verification evidence is forbidden; upstream evidence on state exclusions is public.
 */
export function isForbiddenPublicKey(key: string, parentKey: string | undefined): boolean {
  return FORBIDDEN_PUBLIC_KEYS.has(key) || (key === "evidence" && parentKey === "verification")
}

/** Known private identifier shapes. A heuristic, not a security guarantee (ADR S2-52). */
export const PRIVATE_IDENTIFIER_PATTERNS: readonly { name: string; test: (s: string) => boolean }[] = [
  { name: "Figma node id", test: (s) => /^I?\d+:\d+(;\d+:\d+)*$/.test(s) },
  { name: "Figma URL", test: (s) => /figma\.com\/(design|file|board|proto|make)\//i.test(s) },
  { name: "40-hex key", test: (s) => /^[0-9a-f]{40}$/i.test(s) },
  {
    name: "Figma file key",
    test: (s) => /^[A-Za-z0-9]{22,24}$/.test(s) && /\d/.test(s) && /[a-z]/.test(s) && /[A-Z]/.test(s),
  },
]

/** Minimum length for substring leak matching; shorter sensitive strings match exactly only. */
export const LEAK_SUBSTRING_MIN_LENGTH = 8

/** Identifying fields of governance approval and verification evidence. Enumerations (kind, status) are not sensitive. */
const APPROVAL_FIELDS = new Set(["by"])
const EVIDENCE_FIELDS = new Set(["by", "url", "notes", "run", "test", "digest"])

/**
 * Collects identifying strings that must never be published: every string under `private`,
 * the identity and evidence URL of `approval` objects, and the identifying fields of
 * verification evidence. Dates and enumerations are not identifiers and are excluded.
 */
export function collectSensitiveStrings(doc: unknown, into = new Set<string>()): Set<string> {
  const all = (node: unknown): void => {
    if (typeof node === "string") into.add(node)
    else if (Array.isArray(node)) node.forEach(all)
    else if (node && typeof node === "object") for (const v of Object.values(node)) all(v)
  }
  const fields = (node: unknown, names: ReadonlySet<string>): void => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return
    for (const [k, v] of Object.entries(node)) if (names.has(k) && typeof v === "string") into.add(v)
  }
  const walk = (node: unknown, parentKey?: string): void => {
    if (Array.isArray(node)) node.forEach((v) => walk(v, parentKey))
    else if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        if (k === "private") all(v)
        else if (k === "approval") {
          fields(v, APPROVAL_FIELDS)
          fields((v as { evidence?: unknown }).evidence, EVIDENCE_FIELDS)
        } else if (k === "evidence" && parentKey === "verification") fields(v, EVIDENCE_FIELDS)
        else walk(v, k)
      }
    }
  }
  walk(doc)
  return into
}
