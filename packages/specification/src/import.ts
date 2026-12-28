// Bootstrap importer (ADR S3-15): derives the initial configuration, token-set and Figma
// binding contracts from the Figma variable snapshot. Pure and deterministic. It runs once
// to bootstrap; after review the contracts are canonical and evolve independently. Later
// imports must produce observations and proposals, never overwrite approved contracts.

import type { Snapshot, SnapshotValue, SnapshotVariable } from "@shadgentic/tokens"

type Obj = { [key: string]: unknown }

export const IMPORTER_VERSION = "0.2.0"

/** Figma modes that are user placeholders by design (ADR S3-14); only these can be unconfigured. */
export const PLACEHOLDER_MODES: ReadonlySet<string> = new Set(["Custom"])

/** Platform-independent namespace and tier per Figma collection. */
export const COLLECTIONS: Record<string, { slug: string; namespace: string; tier: "primitive" | "semantic" | "component"; title: string }> = {
  Primitives: { slug: "primitives", namespace: "base", tier: "primitive", title: "Primitives" },
  Mode: { slug: "mode", namespace: "semantic", tier: "semantic", title: "Semantic tokens" },
  Style: { slug: "style", namespace: "component", tier: "component", title: "Component style tokens" },
  Radius: { slug: "radius", namespace: "radius", tier: "semantic", title: "Radius scale" },
  "Base Color": { slug: "base-color", namespace: "base-color", tier: "primitive", title: "Base color palettes" },
  Theme: { slug: "theme", namespace: "theme", tier: "primitive", title: "Theme accent palettes" },
  Font: { slug: "font", namespace: "font", tier: "semantic", title: "Body font" },
  Heading: { slug: "heading", namespace: "heading", tier: "semantic", title: "Heading font" },
  "Menu Accent": { slug: "menu-accent", namespace: "menu-accent", tier: "component", title: "Menu accent" },
  Menu: { slug: "menu", namespace: "menu", tier: "component", title: "Menu surface" },
}

/** The collection switched at runtime (color mode) rather than selected per configuration. */
const COLOR_MODE_COLLECTION = "Mode"

const SHADCN = { project: "shadcn-ui/ui", revision: "055aa6b7837b1808456a24beb4c97a677864aa82", license: "MIT" } as const
const TAILWIND = { project: "tailwindlabs/tailwindcss", revision: "v4.3.3", path: "packages/tailwindcss/theme.css", license: "MIT" } as const

/** Tailwind CSS v4.3.3 palette names (theme.css), plus black and white. */
export const TAILWIND_PALETTES = new Set(
  "amber blue cyan emerald fuchsia gray green indigo lime mauve mist neutral olive orange pink purple red rose sky slate stone taupe teal violet yellow zinc".split(" "),
)

/** Figma names of the semantic tokens with a CSS custom property in the shadcn base-nova theme (globals.css). */
export const SHADCN_SEMANTIC = new Set(
  (
    "background foreground card card-foreground popover popover-foreground primary primary-foreground secondary " +
    "secondary-foreground muted muted-foreground accent accent-foreground destructive border input ring chart-1 chart-2 " +
    "chart-3 chart-4 chart-5 radius sidebar/background sidebar/foreground sidebar/primary sidebar/primary-foreground " +
    "sidebar/accent sidebar/accent-foreground sidebar/border sidebar/ring"
  ).split(" "),
)

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

export function tokenId(collection: string, name: string): string {
  const c = COLLECTIONS[collection]
  if (!c) throw new Error(`Unknown collection "${collection}"`)
  const segments = name.split("/").map(slug)
  if (segments[0] === c.namespace) segments.shift()
  const id = ["sg.token", c.namespace, ...segments].join(".")
  if (!/^sg\.token(\.[a-z0-9]+(-[a-z0-9]+)*)+$/.test(id)) throw new Error(`Invalid token id "${id}" for ${collection}/${name}`)
  return id
}

export const axisId = (collection: string) => (collection === COLOR_MODE_COLLECTION ? "sg.config.axis.color-mode" : `sg.config.axis.${COLLECTIONS[collection]!.slug}`)
export const axisValueId = (collection: string, mode: string) =>
  collection === COLOR_MODE_COLLECTION ? `sg.config.color-mode.${slug(mode)}` : `sg.config.${COLLECTIONS[collection]!.slug}.${slug(mode)}`

const header = (kind: string, id: string, title: string) => ({
  $schema: `https://shadgentic.com/schemas/contracts/0.1/${kind === "binding.figma" ? "binding-figma" : kind}.schema.json`,
  schemaVersion: "0.1.0",
  kind,
  id,
  version: "0.1.0",
  status: "draft",
  title,
  license: { spdx: "LicenseRef-Shadgentic" },
})

/** Token-level provenance where it differs from the token set's. */
function tokenProvenance(v: SnapshotVariable): Obj | undefined {
  if (v.collection === "Primitives" && v.name.startsWith("color/")) {
    const palette = v.name.split("/")[1]!
    if (TAILWIND_PALETTES.has(palette) || palette === "black" || palette === "white") return { class: "upstream-derived", sources: [TAILWIND] }
    return { class: "original", notes: "Shadgentic palette extension; not part of the Tailwind CSS palette." }
  }
  if (v.collection === "Mode" && !SHADCN_SEMANTIC.has(v.name)) {
    if (v.name === "destructive-foreground") return undefined
    return { class: "original", notes: "Shadgentic derived semantic token (D6); no upstream counterpart." }
  }
  return undefined
}

export interface ImportResult {
  configuration: Obj
  tokenSets: Obj[]
  figmaBinding: Obj
  /** Import observations; never silently dropped. */
  notes: string[]
}

export function importSnapshot(snapshot: Snapshot, snapshotSha256: string): ImportResult {
  const notes: string[] = []
  const byKey = new Map(snapshot.variables.map((v) => [`${v.collection}::${v.name}`, v]))
  const idOf = new Map(snapshot.variables.map((v) => [`${v.collection}::${v.name}`, tokenId(v.collection, v.name)]))
  const ids = [...idOf.values()]
  const duplicate = ids.find((id, i) => ids.indexOf(id) !== i)
  if (duplicate) throw new Error(`Token id collision: ${duplicate}`)

  // A token's type follows its literal values; an alias takes its target's type.
  const typeCache = new Map<string, string>()
  const literalType = (v: SnapshotVariable, value: SnapshotValue): string => {
    if ("color" in value) return "color"
    if ("string" in value) return v.inferredType === "fontFamily" ? "fontFamily" : "string"
    if ("float" in value) return v.inferredType === "dimension" ? "dimension" : v.inferredType === "fontWeight" ? "fontWeight" : "number"
    return typeOf(byKey.get(`${value.alias.collection}::${value.alias.name}`)!)
  }
  const typeOf = (v: SnapshotVariable, seen = new Set<string>()): string => {
    const key = `${v.collection}::${v.name}`
    const cached = typeCache.get(key)
    if (cached) return cached
    if (seen.has(key)) throw new Error(`Alias cycle at ${key}`)
    seen.add(key)
    const types = new Set(
      Object.values(v.values).map((value) => ("alias" in value ? typeOf(byKey.get(`${value.alias.collection}::${value.alias.name}`)!, seen) : literalType(v, value))),
    )
    if (types.size !== 1) throw new Error(`${key} mixes types ${[...types].join(", ")}`)
    const t = [...types][0]!
    typeCache.set(key, t)
    return t
  }

  const contractValue = (v: SnapshotVariable, value: SnapshotValue, type: string): Obj => {
    if ("alias" in value) return { alias: idOf.get(`${value.alias.collection}::${value.alias.name}`)! }
    if ("color" in value) return { literal: { color: { space: "srgb", components: value.color.components, alpha: value.color.alpha } } }
    if ("string" in value) return { literal: type === "fontFamily" ? { fontFamily: [value.string] } : { string: value.string } }
    if (type === "dimension") return { literal: { dimension: { value: value.float, unit: "px" } } }
    if (type === "fontWeight") {
      if (!Number.isInteger(value.float)) throw new Error(`${v.collection}/${v.name}: non-integer font weight ${value.float}`)
      return { literal: { fontWeight: value.float } }
    }
    return { literal: { number: value.float } }
  }

  const collections = snapshot.collections
  const tokenSets = collections.map((c) => {
    const meta = COLLECTIONS[c.name]!
    const tokens = snapshot.variables
      .filter((v) => v.collection === c.name)
      .map((v) => {
        const type = typeOf(v)
        const provenance = tokenProvenance(v)
        const base = { id: idOf.get(`${v.collection}::${v.name}`)!, type, tier: meta.tier, ...(provenance ? { provenance } : {}) }
        if (c.modes.length === 1) return { ...base, value: contractValue(v, v.values[c.modes[0]!]!, type) }
        return {
          ...base,
          axes: [axisId(c.name)],
          values: c.modes.map((m) => ({ select: { [axisId(c.name)]: axisValueId(c.name, m) }, value: contractValue(v, v.values[m]!, type) })),
        }
      })
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    return {
      ...header("token-set", `sg.tokenset.${meta.slug}`, meta.title),
      provenance: {
        class: "upstream-derived",
        sources: [c.name === "Primitives" ? TAILWIND : SHADCN],
        notes:
          c.name === "Primitives"
            ? "Imported from the Shadgentic Figma library (bootstrap). Color palettes and scales follow Tailwind CSS; token-level provenance marks Shadgentic additions."
            : "Imported from the Shadgentic Figma library (bootstrap). The collection mirrors a shadcn/ui configuration option; per-token derivation is verified only where the parity report records it.",
      },
      tokens,
    }
  })

  // A placeholder mode is unconfigured while it repeats the collection default. Equal values in
  // any other mode are an equivalence (reported separately), never a configuration status.
  const unconfigured = (collection: string, mode: string, defaultMode: string) =>
    PLACEHOLDER_MODES.has(mode) &&
    snapshot.variables.filter((v) => v.collection === collection).every((v) => JSON.stringify(v.values[mode]) === JSON.stringify(v.values[defaultMode]))

  const axes = [
    {
      id: "sg.config.axis.primitive",
      title: "Primitive library",
      kind: "implementation",
      values: [{ id: "sg.config.primitive.base-ui", title: "Base UI", verification: "unverified" }],
      default: "sg.config.primitive.base-ui",
    },
    ...collections
      .filter((c) => c.modes.length > 1)
      .map((c) => ({
        id: axisId(c.name),
        title: c.name === COLOR_MODE_COLLECTION ? "Color mode" : c.name,
        kind: c.name === COLOR_MODE_COLLECTION ? "color-mode" : "token-mode",
        values: c.modes.map((m) => ({
          id: axisValueId(c.name, m),
          title: m,
          verification: m !== c.defaultMode && unconfigured(c.name, m, c.defaultMode) ? "unconfigured" : "unverified",
        })),
        ...(c.name === COLOR_MODE_COLLECTION ? {} : { default: axisValueId(c.name, c.defaultMode) }),
      })),
  ]

  const configuration = {
    ...header("configuration", "sg.config.shadgentic", "Shadgentic configurations"),
    provenance: { class: "upstream-derived", sources: [SHADCN], notes: "Axes mirror the shadcn/ui configuration options as modelled by the Shadgentic Figma library (bootstrap import)." },
    axes,
    configurations: [
      {
        id: "sg.config.canonical",
        title: "Canonical (base-nova, Neutral)",
        select: {
          "sg.config.axis.primitive": "sg.config.primitive.base-ui",
          "sg.config.axis.style": "sg.config.style.nova",
          "sg.config.axis.base-color": "sg.config.base-color.neutral",
          "sg.config.axis.theme": "sg.config.theme.base",
          "sg.config.axis.radius": "sg.config.radius.default",
          "sg.config.axis.font": "sg.config.font.geist",
          "sg.config.axis.heading": "sg.config.heading.inherit",
          "sg.config.axis.menu-accent": "sg.config.menu-accent.subtle",
          "sg.config.axis.menu": "sg.config.menu.default",
        },
      },
    ],
  }

  const figmaBinding = {
    ...header("binding.figma", "sg.binding.figma.shadgentic-library", "Shadgentic Figma library"),
    provenance: { class: "original", notes: "Generated by the bootstrap importer from the Figma variable snapshot." },
    visibility: "private",
    owner: { kind: "shadgentic", id: "sg" },
    transformVocabulary: "0.2.0",
    library: { name: snapshot.source.library, private: { fileKey: snapshot.source.private.fileKey } },
    tokenSets: tokenSets.map((s) => s.id).sort(),
    modes: collections
      .filter((c) => c.modes.length > 1)
      .map((c) => ({ axis: axisId(c.name), collection: c.name, values: Object.fromEntries(c.modes.map((m) => [axisValueId(c.name, m), m])) })),
    variables: snapshot.variables.map((v) => ({
      token: idOf.get(`${v.collection}::${v.name}`)!,
      collection: v.collection,
      name: v.name,
      transform: { name: "variable" },
      direction: "bidirectional",
      reversibility: "reversible",
      fidelity: "exact",
      verification: { status: "verified", evidence: { kind: "snapshot", digest: `sha256:${snapshotSha256}` } },
      private: { variableId: v.private.variableId, key: v.private.key },
    })).sort((a, b) => (a.token < b.token ? -1 : a.token > b.token ? 1 : 0)),
  }

  return { configuration, tokenSets, figmaBinding, notes }
}
