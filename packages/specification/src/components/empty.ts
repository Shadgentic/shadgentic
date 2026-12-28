// Empty parity adapters: the pinned upstream empty.tsx (emptyMediaVariants for EmptyMedia, one
// static class list per other export) and the six read-only Figma sets that draw it. Every part
// is optional, as upstream: media, title and description sit in the header when there is one,
// and directly in the container otherwise. The outline, background and link options of the
// Figma Empty set are consumer styling and content, not upstream props.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { extractCvaConfigs } from "@shadgentic/upstream"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"

export const EMPTY_SOURCE = "apps/website/src/components/ui/empty.tsx"
const PROPERTIES: [string, string][] = [
  ...["padding-inline-start", "padding-inline-end", "padding-block", "gap", "radius"].map((p) => ["part.root", p] as [string, string]),
  ["part.header", "gap"],
  ...["background-color", "foreground-color", "radius", "width", "height"].map((p) => ["part.media", p] as [string, string]),
  ["part.icon", "icon-size"],
  ...["font-size", "line-height", "font-weight"].map((p) => ["part.title", p] as [string, string]),
  ...["foreground-color", "font-size", "line-height"].map((p) => ["part.description", p] as [string, string]),
  ...["gap", "font-size"].map((p) => ["part.content", p] as [string, string]),
]

const EXPORTS = ["Empty", "EmptyHeader", "EmptyTitle", "EmptyDescription", "EmptyContent"] as const
export type EmptyCode = ComponentCode & { classes: Record<(typeof EXPORTS)[number], string[]>; media: (variant: string) => string[] }

export async function loadEmptyCode(repo: string): Promise<EmptyCode> {
  const source = readFileSync(join(repo, EMPTY_SOURCE), "utf8")
  const config = extractCvaConfigs(EMPTY_SOURCE, source)?.find((c) => c.name === "emptyMediaVariants")
  if (!config) throw new Error("emptyMediaVariants cannot be read statically from the pinned source")
  const { cva, cn } = codeTools(repo)
  const build = cva(config.base, { variants: config.variants, defaultVariants: config.defaultVariants })
  // EmptyMedia renders className={cn(emptyMediaVariants({ variant, className }))}.
  const media = new Map(Object.keys(config.variants.variant!).map((v) => [v, cn(build({ variant: v })).split(/\s+/).filter(Boolean)]))
  const fn = (name: string) => {
    const start = source.indexOf(`function ${name}(`)
    const end = source.indexOf("\nfunction ", start + 1)
    return staticClasses(source.slice(start, end < 0 ? undefined : end), `${EMPTY_SOURCE} ${name}`)
  }
  const classes = Object.fromEntries(EXPORTS.map((n) => [n, fn(n)])) as EmptyCode["classes"]
  const code = await componentCode(repo, [...Object.values(classes), ...media.values()])
  return { ...code, classes, media: (v) => media.get(v)! }
}

export function emptyTree(code: EmptyCode, a: CanonicalAssignment): ElementSpec {
  const present = (p: string) => a.variables.get(`part:${p}`) === true
  const el = (part: string, name: (typeof EXPORTS)[number], slot: string, children?: ElementSpec[]): ElementSpec => ({ part, tag: "div", classes: code.classes[name], attrs: { "data-slot": slot }, ...(children ? { children } : {}) })
  const variant = a.props.get("prop.media-variant")!
  const headed: ElementSpec[] = []
  if (present("part.media")) headed.push({ part: "part.media", tag: "div", classes: code.media(variant), attrs: { "data-slot": "empty-icon", "data-variant": variant }, children: present("part.icon") ? [{ part: "part.icon", tag: "svg", classes: [] }] : [] })
  if (present("part.title")) headed.push(el("part.title", "EmptyTitle", "empty-title"))
  if (present("part.description")) headed.push(el("part.description", "EmptyDescription", "empty-description"))
  const children: ElementSpec[] = present("part.header") ? [el("part.header", "EmptyHeader", "empty-header", headed)] : headed
  if (present("part.content")) children.push(el("part.content", "EmptyContent", "empty-content"))
  return { part: "part.root", tag: "div", classes: code.classes.Empty, attrs: { "data-slot": "empty" }, children }
}

/** Present parts only; the icon exists only in media. */
const applies = (a: CanonicalAssignment, part: string) =>
  part === "part.root" || (a.variables.get(`part:${part}`) !== false && (part !== "part.icon" || a.variables.get("part:part.media") !== false))

export function emptyCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: EmptyCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "container", noStates: "rest" }, classes: () => [], tree: (a) => emptyTree(code, a), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream empty.tsx), evaluated per element tree over every combination of optional parts and both media variants. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "Media, title and description are children of the header when it is present and of the container otherwise; an icon is a direct svg child of the media."],
    deferred: [],
    notes: [
      "The title's color is inherited from the document (not compared); its letter spacing (tracking-tight) and font family are not canonical properties.",
      "The container's border-dashed sets a border style only; a border width and a background are consumer classes. The media's bottom margin (mb-2), maximum widths and text balancing are layout.",
      "Consumer content rules ([&>a]:…) are not evaluated.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
  }, options)
}

const SET_PARTS: Record<string, readonly string[]> = {
  Empty: ["part.root"],
  EmptyHeader: ["part.header", "part.title", "part.description"],
  EmptyMedia: ["part.media", "part.icon"],
  EmptyTitle: ["part.title"],
  EmptyDescription: ["part.description"],
  EmptyContent: ["part.content"],
}

export const emptyFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "container", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true, width: (x) => x.layers.has("part.media"), contentIcon: "part.icon" }),
  // EmptyContent's text in Figma is the slot's sample content, not the part's own style.
  applicability: (o, part, property) =>
    !SET_PARTS[o.set]?.includes(part) || !applies(o.assignment, part) ? "skip" : part === "part.content" && property === "font-size" ? "not-applicable" : "compare",
}

export const emptyFigmaReport = (input: ComponentInputs) => figmaParityReport(input, emptyFigmaAdapter)
