// Publication checks: every structurally valid document is projected through the explicit
// allowlist, validated against its public output schema and scanned for leaks of sensitive
// strings collected from all inputs (cross-document). Sanitized is not authorized: see
// `isAuthorizedForPublication`.

import {
  collectSensitiveStrings,
  escapePointerToken,
  projectPublic,
  type JsonValue,
  type PublicationAllowlists,
  type PublicProjection,
} from "@shadgentic/contracts"
import type { StructuralValidator } from "../ajv.ts"
import { leakMatcherFor } from "../leak-matcher.ts"
import type { LoadedDocument, RuleContext } from "../context.ts"

export interface Leak {
  pointer: string
  match: "exact" | "substring"
}

/** Strings that must never appear in public output: private, approval and evidence values of every input. */
export function sensitiveStrings(documents: readonly LoadedDocument[]): Set<string> {
  const out = new Set<string>()
  for (const d of documents) collectSensitiveStrings(d.data, out)
  return out
}

/** Finds sensitive strings in keys and values: exact matches, and substrings of at least 8 characters (one multi-pattern pass per string). */
export function findLeaks(node: JsonValue, sensitive: ReadonlySet<string>, pointer = ""): Leak[] {
  const long = leakMatcherFor(sensitive)
  const out: Leak[] = []
  const check = (s: string, at: string) => {
    if (sensitive.has(s)) out.push({ pointer: at, match: "exact" })
    else if (long.contains(s)) out.push({ pointer: at, match: "substring" })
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

export function checkPublication(
  ctx: RuleContext,
  structural: StructuralValidator,
  sensitive: ReadonlySet<string>,
  allowlists?: PublicationAllowlists,
): Map<string, PublicProjection> {
  const projections = new Map<string, PublicProjection>()
  for (const doc of ctx.documents) {
    const result = projectPublic(doc.data as unknown as { [key: string]: JsonValue }, allowlists)
    if (!result.ok) {
      ctx.report({
        code: "SG-V005",
        path: doc.path,
        pointer: result.pointers[0] ?? "",
        entityId: doc.data.id,
        message:
          result.reason === "unknown-kind"
            ? `No publication allowlist for kind "${doc.kind}".`
            : `Allowlist would publish forbidden keys at ${result.pointers.join(", ")}.`,
      })
      continue
    }
    let valid = true
    for (const e of structural.validatePublic(doc.kind, result.projection.document)) {
      valid = false
      const extra = e.params && "unevaluatedProperty" in e.params ? ` "${String(e.params.unevaluatedProperty)}"` : ""
      ctx.report({
        code: "SG-V003",
        path: doc.path,
        pointer: e.instancePath,
        entityId: doc.data.id,
        message: `Public projection: ${e.keyword}: ${e.message ?? ""}${extra}`,
      })
    }
    for (const leak of findLeaks(result.projection.document as JsonValue, sensitive)) {
      valid = false
      ctx.report({
        code: "SG-V004",
        path: doc.path,
        pointer: leak.pointer,
        entityId: doc.data.id,
        message: `Public projection contains a private or approval value (${leak.match} match).`,
      })
    }
    if (valid) projections.set(doc.path, result.projection)
  }
  return projections
}

/**
 * Whether a document may appear in public artifacts. Requires status `published`;
 * organization bindings additionally require an explicit public publication grant.
 * Owner filtering is not authorization, and a declared approval is a claim, not proof.
 */
export function isAuthorizedForPublication(doc: LoadedDocument): boolean {
  if (doc.data.status !== "published") return false
  if (doc.kind !== "binding.figma" && doc.kind !== "binding.code") return true
  if (doc.data.owner.kind === "shadgentic") return true
  return doc.data.publication?.audience === "public"
}
