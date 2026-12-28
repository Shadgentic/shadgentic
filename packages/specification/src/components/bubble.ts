// Bubble parity adapters: the pinned upstream bubble.tsx (bubbleVariants on the Bubble root,
// BubbleContent on Base UI useRender, bubbleReactionsVariants on BubbleReactions) and the
// read-only Figma Bubble sets. The variant draws the content's surface from the root through child
// selectors (*:data-[slot=bubble-content]:…); useRender renders BubbleContent's state { slot } as
// data-slot. BubbleGroup is composition (a column with a gap). Interactive rendering (render prop:
// a button or link content with hover fills and a focus ring) is deferred.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUBBLE_SOURCE } from "./message.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export { BUBBLE_SOURCE }
/** Upstream sources the Bubble evidence reads besides bubble.tsx (its cache key): none. */
export const BUBBLE_SOURCES: string[] = []

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
export const BUBBLE_PROPERTIES: [string, string][] = [
  ...pairs("part.root", "gap"),
  ...pairs("part.content", "background-color", "foreground-color", "border-color", "border-width", "radius", "padding-inline-start", "padding-inline-end", "padding-block", "font-size"),
  ...pairs("part.reactions", "background-color", "radius", "padding-inline-start", "padding-inline-end", "padding-block", "gap", "font-size", "line-height", "ring-width", "ring-color"),
]

export type BubbleCode = ComponentCode & { root: (variant: string) => string[]; content: string[]; reactions: (side: string, align: string) => string[]; group: string[] }

const contentLiterals = (text: string) => {
  const m = /function BubbleContent[\s\S]*?className: cn\(\s*"([^"]+)"/.exec(text)
  if (!m) throw new Error(`${BUBBLE_SOURCE}: BubbleContent's class list cannot be read statically.`)
  return m[1]!.split(/\s+/).filter(Boolean)
}

export async function loadBubbleCode(repo: string): Promise<BubbleCode> {
  const text = readFileSync(join(repo, BUBBLE_SOURCE), "utf8")
  const root = cvaOf(repo, BUBBLE_SOURCE, "bubbleVariants")
  const reactions = cvaOf(repo, BUBBLE_SOURCE, "bubbleReactionsVariants")
  const content = contentLiterals(text)
  const group = slotLiterals(text, BUBBLE_SOURCE, "bubble-group")
  const roots = Object.keys(root.variants.variant!).map((variant) => root.build({ variant }))
  const pills = ["top", "bottom"].flatMap((side) => ["start", "end"].map((align) => reactions.build({ side, align })))
  const code = await componentCode(repo, [...roots, content, ...pills, group])
  return { ...code, root: (variant) => root.build({ variant }), content, reactions: (side, align) => reactions.build({ side, align }), group }
}

export interface BubbleShape {
  variant: string
  align: string
  reactions: boolean
  side: string
  reactionsAlign: string
}

/** bubble > (content, reactions): one bubble with the default div content. */
export function bubbleTree(code: BubbleCode, s: BubbleShape): ElementSpec {
  return {
    part: "part.root", tag: "div", classes: code.root(s.variant), attrs: { "data-slot": "bubble", "data-variant": s.variant, "data-align": s.align },
    children: [
      { part: "part.content", tag: "div", classes: code.content, attrs: { "data-slot": "bubble-content" } },
      ...(s.reactions ? [{ part: "part.reactions", tag: "div", classes: code.reactions(s.side, s.reactionsAlign), attrs: { "data-slot": "bubble-reactions", "data-align": s.reactionsAlign, "data-side": s.side } }] : []),
    ],
  }
}

export const bubbleShapeOf = (a: CanonicalAssignment): BubbleShape => ({
  variant: a.props.get("prop.variant")!,
  align: a.props.get("prop.align")!,
  reactions: a.variables.get("part:part.reactions") === true,
  side: a.props.get("prop.reactions-side")!,
  reactionsAlign: a.props.get("prop.reactions-align")!,
})

/** Variants whose content sets no text color of its own: the content inherits the conversation's foreground. */
export const INHERITED_FOREGROUND = ["muted", "outline", "ghost"]

const applies = (a: CanonicalAssignment, part: string) => a.variables.get(`part:${part}`) !== false

/** Representative: BubbleGroup's gap between two bubbles. */
export function bubbleScenarios(code: BubbleCode) {
  const state = { dark: false, dir: "ltr" } as CodeState
  const one = bubbleTree(code, { variant: "muted", align: "start", reactions: false, side: "bottom", reactionsAlign: "end" })
  const m = code.elements({ part: "part.group", tag: "div", classes: code.group, attrs: { "data-slot": "bubble-group" }, children: [one, one] }, state)
  return { coverage: "representative", values: [{ scenario: "BubbleGroup stacks bubbles", gap: m.get("part.group|gap")?.value ?? null }] }
}

export function bubbleCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: BubbleCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: BUBBLE_PROPERTIES, labels: { noParts: "bubble", noStates: "rest" }, classes: () => [], tree: (a) => bubbleTree(code, bubbleShapeOf(a)), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream bubble.tsx) of one bubble, as an element tree (the root, its default div content and the optional reactions), over every variant, both alignments, and the reactions' sides and alignments, in both color modes and directions, at the canonical configuration. BubbleGroup is a representative scenario. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "useRender renders BubbleContent's state { slot } as data-slot=bubble-content; the content is the root's direct child, as the variant's child selectors require.",
      "The content of the muted, outline and ghost variants sets no text color: it inherits the foreground of the page (the conversation's text color).",
    ],
    deferred: [
      { context: "render (interactive rendering)", note: "A content rendered as a button or link (render prop) takes the variant's hover fill ([&>[data-slot=bubble-content]:is(button,a):hover]) and a 3 px focus ring with a ring-colored border; interaction is verified with that rendering (Step 7)." },
    ],
    notes: [
      "The tinted variant's fill reads the tinted-bg token (bg-bubble-tinted-bg) instead of upstream's relative color from the primary (oklch(from var(--primary) 0.93 calc(c*0.4) h), 0.3 in dark mode); its hover reads tinted-bg-hover (DSC-139, OI-056).",
      "The content's relaxed leading (leading-relaxed, a unitless 1.625) has no canonical token: reported, not bound. The bubble.leading.sm token is the reactions' line height (text-sm).",
      "Layout is not compared: the bubble's maximum width (80 %, the full width when ghost), the end alignment (self-end), the content's word wrapping and overflow, the reactions' absolute position and translation over the edge, the ghost variant's border-none (no border is drawn although the width is declared).",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: bubbleScenarios(code),
  }, options)
}

// Figma: Bubble draws the root and its BubbleContent frame (the text layer carries the content's
// color and size); BubbleReactions draws the pill inside a positioning box.
const SET_PARTS: Record<string, readonly string[]> = {
  Bubble: ["part.root", "part.content"],
  BubbleReactions: ["part.reactions"],
}

export const bubbleFigmaAdapter: FigmaParityAdapter = {
  properties: BUBBLE_PROPERTIES,
  unsupported: {
    "line-height": "Not observed: Figma's reactions text uses the leading token, but the pill's line height is read from text only for the content.",
  },
  labels: { noParts: "bubble", noStates: "rest" },
  // BubbleReactions draws the 3 px card-colored ring as the pill's stroke.
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true, ringFromStroke: ["part.reactions"] }),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) ? "compare" : "skip"),
}

export const bubbleFigmaReport = (input: ComponentInputs) => figmaParityReport(input, bubbleFigmaAdapter)
