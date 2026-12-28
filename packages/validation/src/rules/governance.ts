// Licensing, provenance and privacy checks. Privacy is fail-closed: every document kind the
// validator knows is public unless its schema marks a field private, and unknown kinds
// never reach this point (SG-S002).

import { escapePointerToken, PRIVATE_IDENTIFIER_PATTERNS } from "@shadgentic/contracts"
import type { RuleContext } from "../context.ts"

export interface GovernanceOptions {
  /** Licenses approved for public distribution. LicenseRef-Shadgentic is excluded until its terms are approved. */
  approvedLicenses: readonly string[]
}

export function checkLicensing(ctx: RuleContext, options: GovernanceOptions): void {
  for (const doc of ctx.documents) {
    const { status, license, provenance, id } = doc.data
    if (status === "published" && !options.approvedLicenses.includes(license.spdx)) {
      ctx.report({
        code: "SG-L001",
        path: doc.path,
        pointer: "/license/spdx",
        entityId: id,
        observed: license.spdx,
        message: `License "${license.spdx}" is not approved for distribution.`,
      })
    }
    if (provenance.class !== "original" && license.spdx === "LicenseRef-Shadgentic") {
      ctx.report({
        code: "SG-L002",
        path: doc.path,
        pointer: "/provenance/class",
        entityId: id,
        message: `${provenance.class} material under LicenseRef-Shadgentic needs licensing review (docs/licensing.md).`,
      })
    }
  }
}

/**
 * A token-level license must be one of the licenses of the token's effective upstream
 * provenance: upstream MIT material keeps MIT at token level, and original material never
 * claims an upstream license.
 */
export function checkTokenLicensing(ctx: RuleContext): void {
  for (const doc of ctx.documents) {
    if (doc.kind !== "token-set") continue
    const set = doc.data as unknown as { provenance: Provenance; tokens: { id: string; license?: { spdx: string }; provenance?: Provenance }[] }
    set.tokens.forEach((t, i) => {
      if (!t.license) return
      const provenance = t.provenance ?? set.provenance
      const allowed = provenance.class === "original" ? [] : (provenance.sources ?? []).map((s) => s.license)
      if (!allowed.includes(t.license.spdx)) {
        ctx.report({
          code: "SG-L003",
          path: doc.path,
          pointer: `/tokens/${i}/license/spdx`,
          entityId: t.id,
          observed: t.license.spdx,
          message: `License "${t.license.spdx}" is not a license of the token's ${provenance.class} provenance${allowed.length ? ` (${allowed.join(", ")})` : ""}.`,
        })
      }
    })
  }
}

interface Provenance {
  class: string
  sources?: { license: string }[]
}

/** Pointers whose values are expected to be public hashes (upstream Git revisions). */
const PUBLIC_HASH_POINTER = /^(\/tokens\/\d+)?\/provenance\/sources\/\d+\/revision$/

export function checkPrivacy(ctx: RuleContext): void {
  for (const doc of ctx.documents) {
    const walk = (node: unknown, pointer: string): void => {
      if (typeof node === "string") {
        const hit = PRIVATE_IDENTIFIER_PATTERNS.find((p) => p.test(node))
        if (hit && !(hit.name === "40-hex key" && PUBLIC_HASH_POINTER.test(pointer))) {
          ctx.report({
            code: "SG-V001",
            path: doc.path,
            pointer,
            message: `Value looks like a ${hit.name}; private identifiers belong in binding manifests only.`,
          })
        }
      } else if (Array.isArray(node)) node.forEach((v, i) => walk(v, `${pointer}/${i}`))
      else if (node && typeof node === "object") {
        for (const [k, v] of Object.entries(node)) {
          // Private Figma binding fields are the one place platform identifiers belong.
          if (k === "private" && doc.kind === "binding.figma") continue
          walk(v, `${pointer}/${escapePointerToken(k)}`)
        }
      }
    }
    walk(doc.data, "")
  }
}
