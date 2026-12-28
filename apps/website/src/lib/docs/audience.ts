// Which documentation dataset this process may read. Public is the default. Internal data is
// only ever read by a local development server; production builds, CI and Vercel always read
// the public dataset. The environment checks are defense in depth: authorization itself is
// decided by the generator (ADR S5-3, S5-4).

import type { Audience } from "./types"

export function resolveAudience(env: Record<string, string | undefined>): Audience {
  const requested = env.SHADGENTIC_DOCS_AUDIENCE ?? "public"
  if (requested === "public") return "public"
  if (requested !== "internal") throw new Error(`Unknown documentation audience "${requested}".`)
  if (env.NODE_ENV !== "development" || env.CI || env.VERCEL) {
    throw new Error("Internal documentation data is only available to a local development server.")
  }
  return "internal"
}
