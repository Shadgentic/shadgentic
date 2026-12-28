// Marker parity adapters: the pinned upstream marker.tsx (markerVariants on the Base UI useRender
// root, one static class list each for MarkerIcon and MarkerContent) and the read-only Figma
// Marker sets. useRender renders the state { slot, variant } as data-slot and data-variant; the
// separator variant draws its two rules as the root's ::before and ::after, declared identically,
// read through ::after. Link and button rendering (render prop) is deferred.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const MARKER_SOURCE = "apps/website/src/components/ui/marker.tsx"
/** Upstream sources the Marker evidence reads besides marker.tsx (its cache key): none. */
export const MARKER_SOURCES: string[] = []

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
export const MARKER_PROPERTIES: [string, string][] = [
  ...pairs("part.root", "gap", "foreground-color", "font-size", "line-height", "border-block-end-width", "border-color", "padding-block-end"),
  ...pairs("part.icon", "icon-size"),
  ...pairs("part.rule", "background-color", "height"),
]
/** Root properties only the border variant declares. */
const BORDER = new Set(["border-block-end-width", "border-color", "padding-block-end"])

export type MarkerCode = ComponentCode & { root: (variant: string) => string[]; icon: string[]; content: string[]; before: (variant: string) => string[]; after: (variant: string) => string[] }

export async function loadMarkerCode(repo: string): Promise<MarkerCode> {
  const text = readFileSync(join(repo, MARKER_SOURCE), "utf8")
  const marker = cvaOf(repo, MARKER_SOURCE, "markerVariants")
  const icon = slotLiterals(text, MARKER_SOURCE, "marker-icon")
  const content = slotLiterals(text, MARKER_SOURCE, "marker-content")
  const roots = Object.keys(marker.variants.variant!).map((variant) => marker.build({ variant }))
  const code = await componentCode(repo, [...roots, icon, content])
  const pseudo = (prefix: string) => (variant: string) => marker.build({ variant }).filter((c) => c.startsWith(prefix)).map((c) => c.slice(prefix.length))
  return { ...code, root: (variant) => marker.build({ variant }), icon, content, before: pseudo("before:"), after: pseudo("after:") }
}

export interface MarkerShape {
  variant: string
  icon: boolean
}

/** marker (::after the rule) > (icon slot > svg, the icon part, content): one marker rendered as the default div. */
export function markerTree(code: MarkerCode, s: MarkerShape): ElementSpec {
  return {
    part: "part.root", tag: "div", classes: code.root(s.variant), attrs: { "data-slot": "marker", "data-variant": s.variant },
    ...(s.variant === "separator" ? { pseudo: { after: "part.rule" } } : {}),
    children: [
      ...(s.icon ? [{ tag: "span", classes: code.icon, attrs: { "data-slot": "marker-icon", "aria-hidden": "true" }, children: [{ part: "part.icon", tag: "svg", classes: [] }] }] : []),
      { part: "part.content", tag: "span", classes: code.content, attrs: { "data-slot": "marker-content" } },
    ],
  }
}

export const markerShapeOf = (a: CanonicalAssignment): MarkerShape => ({ variant: a.props.get("prop.variant")!, icon: a.variables.get("part:part.icon") === true })

/** The rule exists only in the separator variant; the border, its color and padding only in the border variant. */
const applies = (a: CanonicalAssignment, part: string, property: string) =>
  a.variables.get(`part:${part}`) !== false &&
  (part !== "part.rule" || a.props.get("prop.variant") === "separator") &&
  (part !== "part.root" || !BORDER.has(property) || a.props.get("prop.variant") === "border")

export function markerCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: MarkerCode, options: { memoize?: boolean } = {}) {
  const symmetric = ["default", "separator", "border"].map((variant) => ({ variant, before: code.before(variant), after: code.after(variant), mirrored: JSON.stringify(code.before(variant).map((c) => c.replace(/^mr-/, "m?-"))) === JSON.stringify(code.after(variant).map((c) => c.replace(/^ml-/, "m?-"))) }))
  return codeParityReport(input, code, { properties: MARKER_PROPERTIES, labels: { noParts: "text", noStates: "rest" }, classes: () => [], tree: (a) => markerTree(code, markerShapeOf(a)), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream marker.tsx) of one marker rendered as the default div, as an element tree (the root, the optional icon and the content), over every variant with and without the icon, in both color modes and directions, at the canonical configuration. The separator's rules are read through the root's ::after. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "useRender renders the state { slot, variant } as data-slot and data-variant.",
      "The separator variant's ::before declares the same rule as its ::after (mirrored margin); see the representative check.",
    ],
    deferred: [
      { context: "render (link or button rendering)", note: "A marker rendered as a link is underlined with a 3 px offset and turns foreground on hover ([a]:…); link and button rendering is verified with that rendering (Step 7)." },
    ],
    notes: [
      "Layout is not compared: the full width, the separator's flex-1 rules and centered content, the content's word wrapping.",
      "Animated text effects (the shimmer utility) are consumer classes, not variants (Figma's MarkerContent style option).",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.rule"] },
    representative: { coverage: "representative", values: symmetric },
  }, options)
}

// Figma: Marker draws the row and the icon, its text in a MarkerContent instance; the MarkerContent
// set draws that text alone. The root's text properties (inherited by the content in code) are read
// from the content's text layer.
const SET_PARTS: Record<string, readonly string[]> = {
  Marker: ["part.root", "part.icon"],
  MarkerIcon: ["part.icon"],
  MarkerContent: ["part.root"],
}
const TEXT = new Set(["foreground-color", "font-size", "line-height"])

export const markerFigmaAdapter: FigmaParityAdapter = {
  properties: MARKER_PROPERTIES,
  unsupported: {},
  labels: { noParts: "text", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part === "part.root" && TEXT.has(property) ? "part.content" : part, property, { framePadding: true }),
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) && (o.set !== "MarkerContent" || TEXT.has(property)) ? "compare" : "skip"),
}

export const markerFigmaReport = (input: ComponentInputs) => figmaParityReport(input, markerFigmaAdapter)
