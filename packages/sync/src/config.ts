// shadgentic.config.json: where a company repository keeps its design system (M6), read by the CLI
// and Studio from the repository root. Untrusted, so every path must stay inside the repository.

import { existsSync, readFileSync } from "node:fs"
import { isAbsolute, join, normalize } from "node:path"

export const CONFIG_FILE = "shadgentic.config.json"

export interface Config {
  configVersion: 1
  /** The specification folder: contracts, bindings and the recorded Figma state. */
  specification: string
  /** The governed stylesheet Studio writes and `check` verifies. */
  stylesheet: string
}

export const DEFAULT_CONFIG: Config = { configVersion: 1, specification: "design-system", stylesheet: "styles/shadgentic.css" }

const inside = (p: unknown): p is string => typeof p === "string" && p.length > 0 && p.length <= 200 && !isAbsolute(p) && !normalize(p).startsWith("..") && !p.includes("\0")

export function parseConfig(input: unknown): { ok: true; config: Config } | { ok: false; error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, error: `${CONFIG_FILE} must be an object` }
  const c = input as Record<string, unknown>
  const unknown = Object.keys(c).filter((k) => !["configVersion", "specification", "stylesheet"].includes(k))
  if (unknown.length) return { ok: false, error: `${CONFIG_FILE}: unknown field ${unknown.map((k) => `"${k}"`).join(", ")}` }
  if (c.configVersion !== 1) return { ok: false, error: `${CONFIG_FILE}: configVersion must be 1` }
  for (const k of ["specification", "stylesheet"] as const) if (!inside(c[k])) return { ok: false, error: `${CONFIG_FILE}: ${k} must be a relative path inside the repository` }
  return { ok: true, config: c as unknown as Config }
}

export function readConfig(root: string): { ok: true; config: Config } | { ok: false; error: string } {
  let raw: string
  try {
    raw = readFileSync(join(root, CONFIG_FILE), "utf8")
  } catch {
    return { ok: false, error: `no ${CONFIG_FILE} in ${root} (run \`shadgentic init\` to create a repository)` }
  }
  try {
    return parseConfig(JSON.parse(raw))
  } catch {
    return { ok: false, error: `${CONFIG_FILE} is not valid JSON` }
  }
}

/** Where the specification and the governed stylesheet live in a repository. */
export interface Layout {
  specification: string
  stylesheet: string
}

/** The Shadgentic reference repository, which has no configuration file. */
export const REFERENCE_LAYOUT: Layout = { specification: "packages/specification", stylesheet: "apps/website/src/app/globals.css" }

/** A company repository's layout from its configuration, else the reference layout. Throws on an invalid configuration. */
export function layoutOf(root: string): Layout {
  if (!existsSync(join(root, CONFIG_FILE))) return REFERENCE_LAYOUT
  const c = readConfig(root)
  if (!c.ok) throw new Error(c.error)
  return { specification: normalize(c.config.specification), stylesheet: normalize(c.config.stylesheet) }
}

/**
 * The only files Studio may write in a repository (governed output): token sets, the agreed Figma
 * values and the governed stylesheet; for a library registration also the Figma binding and the
 * recorded capture; for a change that adds tokens also the Figma and code bindings. Repository-relative,
 * forward slashes.
 */
export function isGovernedPath(layout: Layout, path: string, options: { registration?: boolean; addsTokens?: boolean } = {}): boolean {
  const spec = layout.specification.split("\\").join("/").replace(/\/$/, "")
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const name = "[a-z0-9-]+\\.json"
  const files = [
    `contracts/tokens/${name}`,
    "evidence/figma/agreed-values\\.json",
    ...(options.registration ? [`bindings/figma/${name}`, "evidence/figma/variables\\.snapshot\\.json"] : []),
    // A change that adds tokens (addition.ts) also maps them in the two bindings, and only those.
    ...(options.addsTokens ? ["bindings/figma/shadgentic-library\\.json", "bindings/code/website\\.json"] : []),
  ]
  return path === layout.stylesheet.split("\\").join("/") || new RegExp(`^${escape(spec)}/(${files.join("|")})$`).test(path)
}
