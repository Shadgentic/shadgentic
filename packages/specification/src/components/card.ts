// Card parity adapters: the pinned upstream card.tsx (one static class list per export) and the
// six read-only Figma component sets that draw it (Card, CardHeader, CardTitle, CardDescription,
// CardContent, CardFooter). The card's size and spacing reach the parts through the data-size
// attribute (named group/card), which selects the parts' spacing utilities, so each
// assignment is evaluated as an element tree. Every part is optional, as upstream: title,
// description and action sit in the header when there is one, and directly in the card otherwise.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"

export const CARD_SOURCE = "apps/website/src/components/ui/card.tsx"
const PADDING_INLINE = ["padding-inline-start", "padding-inline-end"]
const TYPE = ["foreground-color", "font-size", "line-height"]
const PROPERTIES: [string, string][] = [
  ...["background-color", "radius", "ring-width", "ring-color", "gap", "padding-block-start", "padding-block-end"].map((p) => ["part.root", p] as [string, string]),
  ...[...PADDING_INLINE, "gap"].map((p) => ["part.header", p] as [string, string]),
  ...[...TYPE, "font-weight"].map((p) => ["part.title", p] as [string, string]),
  ...TYPE.map((p) => ["part.description", p] as [string, string]),
  ...[...PADDING_INLINE, ...TYPE].map((p) => ["part.content", p] as [string, string]),
  ...["background-color", "border-color", "border-block-start-width", ...PADDING_INLINE, "padding-block-start", "padding-block-end"].map((p) => ["part.footer", p] as [string, string]),
]

const EXPORTS = ["Card", "CardHeader", "CardTitle", "CardDescription", "CardAction", "CardContent", "CardFooter"] as const
export type CardCode = ComponentCode & { classes: Record<(typeof EXPORTS)[number], string[]> }

/** Each export's class list: one cn("…", className) per function. */
export async function loadCardCode(repo: string): Promise<CardCode> {
  const source = readFileSync(join(repo, CARD_SOURCE), "utf8")
  const fn = (name: string) => {
    const start = source.indexOf(`function ${name}(`)
    const end = source.indexOf("\nfunction ", start + 1)
    return staticClasses(source.slice(start, end < 0 ? undefined : end), `${CARD_SOURCE} ${name}`)
  }
  const classes = Object.fromEntries(EXPORTS.map((n) => [n, fn(n)])) as CardCode["classes"]
  const code = await componentCode(repo, Object.values(classes))
  return { ...code, classes }
}

/** The rendered tree of an assignment: present parts in the documented order. */
export function cardTree(code: CardCode, a: CanonicalAssignment): ElementSpec {
  const present = (p: string) => a.variables.get(`part:${p}`) === true
  const el = (part: string, name: (typeof EXPORTS)[number], slot: string, children?: ElementSpec[]): ElementSpec => ({ part, tag: "div", classes: code.classes[name], attrs: { "data-slot": slot }, ...(children ? { children } : {}) })
  const headed: ElementSpec[] = []
  if (present("part.title")) headed.push(el("part.title", "CardTitle", "card-title"))
  if (present("part.description")) headed.push(el("part.description", "CardDescription", "card-description"))
  if (present("part.action")) headed.push(el("part.action", "CardAction", "card-action"))
  const children: ElementSpec[] = []
  if (present("part.image")) children.push({ part: "part.image", tag: "img", classes: [] })
  if (present("part.header")) children.push(el("part.header", "CardHeader", "card-header", headed))
  else children.push(...headed)
  if (present("part.content")) children.push(el("part.content", "CardContent", "card-content"))
  if (present("part.footer")) children.push(el("part.footer", "CardFooter", "card-footer"))
  return { part: "part.root", tag: "div", classes: code.classes.Card, attrs: { "data-slot": "card", "data-size": a.props.get("prop.size")! }, children }
}

/** Present parts only; the header gap separates the text and action columns, so it needs an action. */
const applies = (a: CanonicalAssignment, part: string, property: string) =>
  (part === "part.root" || a.variables.get(`part:${part}`) !== false) && !(part === "part.header" && property === "gap" && a.variables.get("part:part.action") !== true)

export function cardCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: CardCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(
    input,
    code,
    { properties: PROPERTIES, labels: { noParts: "surface", noStates: "rest" }, classes: () => [], tree: (a) => cardTree(code, a), applies, expectedFlags: ["dark"] },
    {
      scope: "Static code parity (Tailwind compilation of the pinned upstream card.tsx), evaluated per element tree over every combination of optional parts. Not browser-rendered conformance and not accessibility conformance.",
      assumptions: [
        "Canonical configuration; 16 px root font size.",
        "Browser supports color-mix(): the @supports branches apply.",
        "Title, description and action are children of the header when it is present and of the card otherwise; an image is the card's first child.",
      ],
      deferred: [],
      notes: [
        "Content, title and description inherit color and typography from the card where they set none (CSS inheritance in the element tree).",
        "Layout (flex, grid columns and rows, self and justify alignment, overflow), partial radii on the image, header and footer, and font-family (font-heading) are not canonical properties (unrepresented).",
        "Consumer content rules ([.border-b]:pb-…) depend on consumer classes and are not evaluated.",
      ],
      expectedScope: { fixedContexts: [], assumedPresent: [] },
    },
    options,
  )
}

/** The parts each Figma set draws; a part is compared only in the sets that represent it. */
const SET_PARTS: Record<string, readonly string[]> = {
  Card: ["part.root"],
  CardHeader: ["part.header", "part.title", "part.description"],
  CardTitle: ["part.title"],
  CardDescription: ["part.description"],
  CardContent: ["part.content"],
  CardFooter: ["part.footer"],
}

export const cardFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "surface", noStates: "rest" },
  // Figma draws the card ring as the frame's stroke.
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true, ringFromStroke: ["part.root"] }),
  applicability: (o, part, property) =>
    !SET_PARTS[o.set]?.includes(part) || !applies(o.assignment, part, property) ? "skip" : "compare",
}

export const cardFigmaReport = (input: ComponentInputs) => figmaParityReport(input, cardFigmaAdapter)
