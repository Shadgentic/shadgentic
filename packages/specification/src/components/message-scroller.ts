// Message Scroller parity adapters: the pinned upstream message-scroller.tsx (one cn(…) class list per
// part; MessageScrollerButton passes its classes through the primitive's useRender to Button, which
// merges them over buttonVariants with cn) over the @shadcn/react 0.3.1 Message Scroller primitive,
// whose data attributes the tree reproduces (data-direction, data-active, data-variant, data-size), and
// the read-only Figma Message Scroller components. Scrolling, following, anchoring, visibility and the
// fade are runtime: no scroll geometry is simulated.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { BUBBLE_SOURCE, MESSAGE_SOURCE } from "./message.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const MESSAGE_SCROLLER_SOURCE = "apps/website/src/components/ui/message-scroller.tsx"
/** Upstream sources the Message Scroller evidence reads besides message-scroller.tsx (its cache key): the buttons render Button; Message and Bubble fill the representative transcript. */
export const MESSAGE_SCROLLER_SOURCES = [BUTTON_SOURCE, MESSAGE_SOURCE, BUBBLE_SOURCE]
/** The primitive the component renders: its installed version is in the evidence key. */
export const MESSAGE_SCROLLER_PACKAGES = ["@shadcn/react"]

const BUTTON_VARIANTS = ["default", "outline", "secondary", "ghost", "destructive", "link"]
const BUTTON_SIZES = ["default", "xs", "sm", "lg", "icon", "icon-xs", "icon-sm", "icon-lg"]

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
export const MESSAGE_SCROLLER_PROPERTIES: [string, string][] = [
  ...pairs("part.content", "gap"),
  ...pairs("part.button", "background-color", "foreground-color", "border-color", "border-width", "radius", "height", "width", "ring-width", "ring-color", "opacity", "pointer-events"),
  ...pairs("part.icon", "icon-size"),
]
/** Properties the scroller's own classes set over Button's (cn keeps the scroller's). */
const OVERRIDDEN = ["background-color", "foreground-color", "border-color"]
/** Properties Button alone decides for every variant and size. */
const BUTTON_OWNED = ["border-width", "radius", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight", "ring-width", "ring-color"]

const FIXED_REASON =
  "Consumer-composed: no compared declaration of message-scroller.tsx or button.tsx reads this part's presence (the scroller has no has-, group- or peer- selector on its parts), so the part's absence changes no compared value of another part (exhaustive independence test)."
const ICON_REASON = "Rendered by MessageScrollerButton itself when it has no children (message-scroller.tsx), inside the button: present whenever the button is and the consumer passes no content; its absence (consumer content) changes no compared value of another part (exhaustive independence test)."
/** Parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const MESSAGE_SCROLLER_FIXED_PARTS = ["part.item", "part.button", "part.icon"].map((id) => ({ id, reason: id === "part.icon" ? ICON_REASON : FIXED_REASON }))
/** Parts a removal takes with it (descendants in the tree): the independence test excludes them. */
export const MESSAGE_SCROLLER_DESCENDANTS: Record<string, string[]> = { "part.button": ["part.icon"] }

interface Lists { root: string[]; viewport: string[]; content: string[]; item: string[]; button: string[] }
export type MessageScrollerCode = ComponentCode & Lists & {
  /** The rendered button's classes: cn(buttonVariants({ variant, size }), "<scroller classes>"). */
  scrollButton: (variant: string, size: string) => string[]
  /** A standalone Button of a variant and size. */
  plainButton: (variant: string, size: string) => string[]
  /** The same classes compiled with Message, MessageContent and Bubble, for the representative transcript only (their selectors stay out of the scroller's report). */
  transcript: ComponentCode & { message: string[]; messageContent: string[]; bubble: string[] }
}

export async function loadMessageScrollerCode(repo: string): Promise<MessageScrollerCode> {
  const text = readFileSync(join(repo, MESSAGE_SCROLLER_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, MESSAGE_SCROLLER_SOURCE, `message-scroller${slot ? `-${slot}` : ""}`)
  const lists: Lists = { root: s(""), viewport: s("viewport"), content: s("content"), item: s("item"), button: s("button") }
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  // useRender joins the scroller's className into the rendered Button's props; Button merges it over buttonVariants with cn.
  const scrollButton = (variant: string, size: string) => button.cn(button.build({ variant, size }).join(" "), lists.button.join(" "))
  const plainButton = (variant: string, size: string) => button.build({ variant, size })
  const messageText = readFileSync(join(repo, MESSAGE_SOURCE), "utf8")
  const message = slotLiterals(messageText, MESSAGE_SOURCE, "message")
  const messageContent = slotLiterals(messageText, MESSAGE_SOURCE, "message-content")
  const bubble = cvaOf(repo, BUBBLE_SOURCE, "bubbleVariants").build({})
  const buttons = BUTTON_VARIANTS.flatMap((v) => BUTTON_SIZES.flatMap((z) => [scrollButton(v, z), plainButton(v, z)]))
  const code = await componentCode(repo, [...Object.values(lists), ...buttons], undefined, { composition: true })
  const transcript = await componentCode(repo, [...Object.values(lists), scrollButton("secondary", "icon-sm"), message, messageContent, bubble], undefined, { composition: true })
  return { ...code, ...lists, scrollButton, plainButton, transcript: { ...transcript, message, messageContent, bubble } }
}

export interface MessageScrollerShape {
  variant: string
  size: string
  direction: string
  active: boolean
  focus: boolean
  /** Fixed parts, present in the enumeration; the independence test removes each (keyed by part id). */
  absent?: ReadonlySet<string>
  /** Item contents (representative transcripts); one empty item by default. */
  items?: ElementSpec[][]
}

/** message-scroller > (viewport (region) > content (log) > item…, button > svg). The tail spacer has no class (spacerClassName unset) and is omitted. */
export function messageScrollerTree(code: MessageScrollerCode, s: MessageScrollerShape): ElementSpec {
  const has = (part: string) => !s.absent?.has(part)
  const items = (s.items ?? [[]]).map((children, i): ElementSpec => ({ ...(i === 0 ? { part: "part.item" } : {}), tag: "div", classes: code.item, attrs: { "data-slot": "message-scroller-item", "data-message-id": `m${i}`, "data-scroll-anchor": "false" }, children }))
  const button: ElementSpec[] = has("part.button")
    ? [{
        part: "part.button", tag: "button", classes: code.scrollButton(s.variant, s.size),
        attrs: { "data-slot": "message-scroller-button", "data-direction": s.direction, "data-variant": s.variant, "data-size": s.size, "data-active": String(s.active), type: "button", ...(s.active ? {} : { inert: "", tabindex: "-1" }) },
        ...(s.focus ? { focused: true } : {}),
        children: has("part.icon") ? [{ part: "part.icon", tag: "svg", classes: ["lucide", "lucide-arrow-down"], attrs: { "aria-hidden": "true" } }, { tag: "span", classes: ["sr-only"] }] : [{ tag: "span", classes: [] }],
      }]
    : []
  return {
    part: "part.root", tag: "div", classes: code.root, attrs: { "data-slot": "message-scroller" },
    children: [
      { part: "part.viewport", tag: "div", classes: code.viewport, attrs: { "data-slot": "message-scroller-viewport", role: "region", "aria-label": "Messages", tabindex: "0" }, children: [
        { part: "part.content", tag: "div", classes: code.content, attrs: { "data-slot": "message-scroller-content", role: "log", "aria-relevant": "additions" }, children: has("part.item") ? items : [] },
      ] },
      ...button,
    ],
  }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const messageScrollerShapeOf = (a: CanonicalAssignment): MessageScrollerShape => ({
  variant: a.props.get("prop.variant")!,
  size: a.props.get("prop.size")!,
  direction: a.props.get("prop.direction")!,
  active: flag(a, "state:state.active"),
  focus: flag(a, "state:state.focus-visible"),
})

const applies = (a: CanonicalAssignment, part: string) => a.variables.get(`part:${part}`) !== false

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const BASE: MessageScrollerShape = { variant: "secondary", size: "icon-sm", direction: "end", active: true, focus: false }

/**
 * Representative:
 * - the scroll button at every Button variant and size: Button's own values (size, radius, border width,
 *   paddings, text, focus ring) equal a standalone Button of that variant and size, and the scroller's
 *   overridden colors equal the default scroll button's, at rest and hovered, in both color modes;
 * - a transcript of twelve items holding Message and Bubble markup: every scroller part's values equal
 *   those of one empty item (message count and content do not change the scroller's presentation).
 */
export function messageScrollerScenarios(code: MessageScrollerCode) {
  const values: Record<string, unknown>[] = []
  for (const dark of [false, true]) {
    for (const hover of [false, true]) {
      const state = { dark, dir: "ltr", hover } as CodeState
      const reference = code.elements(messageScrollerTree(code, BASE), state)
      const fromButton = new Set<string>()
      const fromScroller = new Set<string>()
      for (const variant of BUTTON_VARIANTS) {
        for (const size of BUTTON_SIZES) {
          const m = code.elements(messageScrollerTree(code, { ...BASE, variant, size }), state)
          const alone = code.elements({ tag: "div", classes: [], children: [{ part: "part.x", tag: "button", classes: code.plainButton(variant, size), attrs: { type: "button", "data-slot": "button" } }] }, state)
          for (const p of BUTTON_OWNED) if (json(m, `part.button|${p}`) !== json(alone, `part.x|${p}`)) fromButton.add(`${variant}/${size} ${p}`)
          for (const p of OVERRIDDEN) if (json(m, `part.button|${p}`) !== json(reference, `part.button|${p}`)) fromScroller.add(`${variant}/${size} ${p}`)
        }
      }
      const n = BUTTON_VARIANTS.length * BUTTON_SIZES.length
      values.push({ scenario: `the scroll button's Button-owned values equal Button at every variant and size (${n})${hover ? ", hovered" : ""}`, dark, status: fromButton.size ? "differs" : "same", ...(fromButton.size ? { differing: [...fromButton] } : {}) })
      values.push({ scenario: `the scroll button's own colors are kept at every variant and size (${n})${hover ? ", hovered" : ""}`, dark, status: fromScroller.size ? "differs" : "same", ...(fromScroller.size ? { differing: [...fromScroller] } : {}) })
    }
  }
  const t = code.transcript
  const content = (i: number): ElementSpec[] => [{
    tag: "div", classes: t.message, attrs: { "data-slot": "message", "data-align": i % 2 ? "end" : "start" },
    children: [{ tag: "div", classes: t.messageContent, attrs: { "data-slot": "message-content" }, children: [{ tag: "div", classes: t.bubble, attrs: { "data-slot": "bubble" } }] }],
  }]
  for (const dark of [false, true]) {
    const state = { dark, dir: "ltr" } as CodeState
    const one = t.elements(messageScrollerTree(code, BASE), state)
    const many = t.elements(messageScrollerTree(code, { ...BASE, items: Array.from({ length: 12 }, (_, i) => content(i)) }), state)
    const differing = MESSAGE_SCROLLER_PROPERTIES.filter(([p, q]) => json(one, `${p}|${q}`) !== json(many, `${p}|${q}`)).map(([p, q]) => `${p} ${q}`)
    values.push({ scenario: "a transcript of twelve items holding Message, MessageContent and Bubble equals one empty item", dark, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
  }
  return { coverage: "representative", values }
}

export function messageScrollerCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: MessageScrollerCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: MESSAGE_SCROLLER_PROPERTIES, labels: { noParts: "message-scroller", noStates: "rest" }, classes: () => [], tree: (a) => messageScrollerTree(code, messageScrollerShapeOf(a)), applies, expectedFlags: ["dark", "focusVisible", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream message-scroller.tsx with button.tsx's buttonVariants, merged as Button merges them) of one message scroller as a composed tree (the frame, the viewport, the content with one item, and one scroll button with its arrow icon), with the data attributes the @shadcn/react 0.3.1 primitive renders, over both button directions and every combination of the button's active, hovered and focused states, in both color modes and directions, at the canonical configuration. The button's Button variants and sizes and an arbitrary transcript are representative scenarios. Declared CSS values only: no scroll position, scroll geometry, following, anchoring, content growth or visibility is simulated. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "The data attributes are the primitive's (@shadcn/react 0.3.1): data-direction and data-active (true or false, from the scroll state) on the button, with data-variant and data-size from the wrapper; the inactive button is inert and out of the tab order.",
      "One item represents every item: no class reads an item's position, count, content or scroll anchor (a representative scenario places twelve items with Message and Bubble markup).",
      "The button's classes are cn(buttonVariants({ variant, size }), the scroller's classes): useRender joins the scroller's className into the rendered Button, and Button merges it over its variant and size, so the scroller's background, foreground, border and hover background replace the variant's while the variant's other modifiers (for example dark:) remain.",
      "The hovered and focused states are the pointer over, and keyboard focus on, the scroll button.",
    ],
    deferred: [
      { context: "scroll behavior", note: "The opening position, following the end (autoScroll) and its release by wheel, touch, scroll keys or a scrollbar drag, anchoring of newly appended scrollAnchor items with the tail spacer, content growth, prepend preservation, the scroll commands and visibility are the primitive's runtime behavior (Step 7); no scroll position or geometry is simulated." },
      { context: "button activity", note: "data-active comes from the scroll state; on the server and before the first measurement both buttons are inactive (transparent, inert). The inactive button's scale and translation off its edge (data-[active=false]:scale-95, translate-y-full or -translate-y-full), its placement (bottom-4 or top-4, inset-s-1/2 with -translate-x-1/2), the transition durations and easings and the start button's rotated arrow are transforms, positions and transitions outside the property vocabulary; verified in the browser (Step 7)." },
      { context: "fade", note: "The viewport's bottom fade (scroll-fade-b) is a mask driven by a scroll-driven animation inside @supports (animation-timeline: scroll()), with a static fallback inside @supports not (…): both rules are listed among the unsupported selectors; its appearance while content overflows is verified in the browser (Step 7)." },
      { context: "viewport", note: "The viewport's overflow (overflow-y-auto, overscroll-contain), layout containment (contain-content), thin stable scrollbar (scrollbar-thin, scrollbar-gutter-stable) and its transparent scrollbar while autoscrolling (data-autoscrolling) are outside the property vocabulary (unrepresented classes); declared, not compared." },
      { context: "pending scroll", note: "With defaultScrollPosition end or last-anchor (the default end), the server renders data-pending-scroll on the frame and the viewport, which hides the viewport (data-pending-scroll:invisible) until the client applies the opening position; visibility is outside the property vocabulary, and hydration is verified in the browser (Step 7)." },
      { context: "items", note: "Items render with content-visibility auto and a 10 rem intrinsic size ([content-visibility:auto], [contain-intrinsic-size:auto_10rem]); rendering skipped off screen is runtime (Step 7)." },
      { context: "right to left", note: "The button's right-to-left translation (rtl:translate-x-1/2) is listed among the unsupported selectors; its logical inset is unrepresented; verified in the browser (Step 7)." },
      { context: "4aaea19", note: "The installed @shadcn/react 0.3.1 lacks the pinned upstream's 4aaea19, which drains the tail spacer after a manual scroll during an anchored stream and re-arms following only once the spacer is empty. It changes no markup, class or data attribute; the difference is runtime and recorded for Step 7 (docs/discovery/0024)." },
      { context: "workflow", note: "Messages and their content, loading history, streaming, persistence and conversation management are the application's and outside the component." },
    ],
    notes: [
      "The frame's and viewport's full size (size-full, min-h-0, min-w-0) and the content's height (h-max, min-h-full) are reported, not bound: percentage sizes and minimum sizes have no token.",
      "Figma's message-scroller component tokens for the frame (background, border, border width and radius) have no counterpart in message-scroller.tsx, whose frame is unstyled; they are not bound (DSC-157).",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: messageScrollerScenarios(code),
    fixedProps: [
      { id: "prop.default-scroll-position", value: "end", reason: "The opening position changes runtime behavior and the server's data-pending-scroll, which only sets visibility (outside the property vocabulary); no compared value reads it." },
      { id: "prop.behavior", value: "smooth", reason: "The click's native scroll behavior is runtime; no class reads it." },
      { id: "prop.variant", value: "secondary", reason: "The button's variant is Button's (buttonVariants), merged under the scroller's colors; every variant and size is compared in a representative scenario." },
      { id: "prop.size", value: "icon-sm", reason: "The button's size is Button's (buttonVariants); every variant and size is compared in a representative scenario." },
    ],
    fixedParts: MESSAGE_SCROLLER_FIXED_PARTS,
  }, options)
}

// Figma: MessageScrollerContent's children slot holds the items with the content's gap; the button set
// draws the button and its arrow. MessageScroller and MessageScrollerItem compare nothing of their own
// (the frame is unstyled; an item has no styles).
const SET_PARTS: Record<string, readonly string[]> = {
  MessageScroller: [],
  MessageScrollerContent: ["part.content"],
  MessageScrollerItem: [],
  MessageScrollerButton: ["part.button", "part.icon"],
}

export const messageScrollerFigmaAdapter: FigmaParityAdapter = {
  properties: MESSAGE_SCROLLER_PROPERTIES,
  unsupported: {
    "foreground-color": "Not observed for the button: its arrow's color belongs to the nested icon instance's vector, which the capture does not read for the set's variants.",
    opacity: "Not observed: Figma draws only the active button; the inactive button's transparency is not drawn.",
    "pointer-events": "Not observed: pointer events have no Figma representation.",
  },
  labels: { noParts: "message-scroller", noStates: "rest" },
  observe: (o, part, property) => {
    if (property === "opacity" || property === "pointer-events" || (part === "part.button" && property === "foreground-color")) return undefined
    return figmaValue(o, part, property, { framePadding: true, width: () => part === "part.button", height: () => part === "part.button" })
  },
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) ? "compare" : "skip"),
}

export const messageScrollerFigmaReport = (input: ComponentInputs) => figmaParityReport(input, messageScrollerFigmaAdapter)
