// Attachment parity adapters: the pinned upstream attachment.tsx (attachmentVariants on the root,
// attachmentMediaVariants on AttachmentMedia, one static class list each for the content, title,
// description and actions, AttachmentAction rendering the Button component, AttachmentTrigger on
// Base UI useRender) and the read-only Figma Attachment sets. The root's padding reads which parts
// it holds (has-data-[slot=…]) and its hover fill a direct link or button child (the trigger); the
// media, title and description read the root's state, size and orientation through
// group/attachment. Uploading, previews and removal are the application's.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const ATTACHMENT_SOURCE = "apps/website/src/components/ui/attachment.tsx"
/** Upstream sources the Attachment evidence reads besides attachment.tsx (its cache key): the action renders Button. */
export const ATTACHMENT_SOURCES = [BUTTON_SOURCE]

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
const PADDING = ["padding-inline-start", "padding-inline-end", "padding-block"]
export const ATTACHMENT_PROPERTIES: [string, string][] = [
  ...pairs("part.root", "background-color", "foreground-color", "border-color", "border-width", "radius", "gap", "font-size", ...PADDING),
  ...pairs("part.media", "background-color", "foreground-color", "radius", "opacity"),
  ...pairs("part.icon", "icon-size"),
  ...pairs("part.title", "font-weight"),
  ...pairs("part.description", "font-size", "foreground-color"),
]
/** Button properties compared between the action and a standalone Button of its variant and size. */
const BUTTON_PROPERTIES = ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight"]

/** Parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const ATTACHMENT_FIXED_PARTS = ["part.title", "part.description", "part.actions", "part.action"].map((id) => ({
  id,
  reason: "Consumer-composed: no compared declaration of attachment.tsx or button.tsx reads these parts' presence (the root's padding reads the content and the media, its hover fill a direct link or button child, which the actions are not), so the part's absence changes no compared value of another part (exhaustive independence test).",
}))

interface Lists { content: string[]; title: string[]; description: string[]; actions: string[]; trigger: string[] }
export type AttachmentCode = ComponentCode & Lists & { root: (size: string, orientation: string) => string[]; media: (variant: string) => string[]; action: string[]; button: (variant: string, size: string) => string[] }

const triggerLiterals = (text: string) => {
  const m = /function AttachmentTrigger[\s\S]*?className: cn\(\s*"([^"]+)"/.exec(text)
  if (!m) throw new Error(`${ATTACHMENT_SOURCE}: AttachmentTrigger's class list cannot be read statically.`)
  return m[1]!.split(/\s+/).filter(Boolean)
}

export async function loadAttachmentCode(repo: string): Promise<AttachmentCode> {
  const text = readFileSync(join(repo, ATTACHMENT_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, ATTACHMENT_SOURCE, slot)
  const root = cvaOf(repo, ATTACHMENT_SOURCE, "attachmentVariants")
  const media = cvaOf(repo, ATTACHMENT_SOURCE, "attachmentMediaVariants")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  // AttachmentAction renders <Button variant={variant ?? "ghost"} size="icon-xs" className={cn(className)} />.
  const btn = (variant: string, size: string) => button.build({ variant, size })
  const lists: Lists = { content: s("attachment-content"), title: s("attachment-title"), description: s("attachment-description"), actions: s("attachment-actions"), trigger: triggerLiterals(text) }
  const roots = ["default", "sm", "xs"].flatMap((size) => ["horizontal", "vertical"].map((orientation) => root.build({ size, orientation })))
  const medias = ["icon", "image"].map((variant) => media.build({ variant }))
  const code = await componentCode(repo, [...roots, ...medias, ...Object.values(lists), btn("ghost", "icon-xs")], undefined, { composition: true })
  return { ...code, ...lists, root: (size, orientation) => root.build({ size, orientation }), media: (variant) => media.build({ variant }), action: btn("ghost", "icon-xs"), button: btn }
}

export interface AttachmentShape {
  state: string
  size: string
  orientation: string
  mediaVariant: string
  media: boolean
  icon: boolean
  content: boolean
  trigger: boolean
  /** Fixed parts, present in the enumeration; the independence test removes each. */
  title?: boolean
  description?: boolean
  actions?: boolean
  action?: boolean
}

/** attachment > (media > svg | img, content > (title, description), actions > action, trigger). */
export function attachmentTree(code: AttachmentCode, s: AttachmentShape): ElementSpec {
  const has = (x: boolean | undefined) => x !== false
  const mediaChild: ElementSpec[] = s.mediaVariant === "image" ? [{ tag: "img", classes: [] }] : s.icon ? [{ part: "part.icon", tag: "svg", classes: [] }] : []
  return {
    part: "part.root", tag: "div", classes: code.root(s.size, s.orientation), attrs: { "data-slot": "attachment", "data-state": s.state, "data-size": s.size, "data-orientation": s.orientation },
    children: [
      ...(s.media ? [{ part: "part.media", tag: "div", classes: code.media(s.mediaVariant), attrs: { "data-slot": "attachment-media", "data-variant": s.mediaVariant }, children: mediaChild }] : []),
      ...(s.content
        ? [{
            part: "part.content", tag: "div", classes: code.content, attrs: { "data-slot": "attachment-content" },
            children: [
              ...(has(s.title) ? [{ part: "part.title", tag: "span", classes: code.title, attrs: { "data-slot": "attachment-title" } }] : []),
              ...(has(s.description) ? [{ part: "part.description", tag: "span", classes: code.description, attrs: { "data-slot": "attachment-description" } }] : []),
            ],
          }]
        : []),
      ...(has(s.actions) ? [{ part: "part.actions", tag: "div", classes: code.actions, attrs: { "data-slot": "attachment-actions" }, children: has(s.action) ? [{ part: "part.action", tag: "button", classes: code.action, attrs: { type: "button", "data-slot": "attachment-action" }, children: [{ tag: "svg", classes: [] }] }] : [] }] : []),
      ...(s.trigger ? [{ part: "part.trigger", tag: "button", classes: code.trigger, attrs: { type: "button", "data-slot": "attachment-trigger" } }] : []),
    ],
  }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const attachmentShapeOf = (a: CanonicalAssignment): AttachmentShape => ({
  state: a.props.get("prop.state")!,
  size: a.props.get("prop.size")!,
  orientation: a.props.get("prop.orientation")!,
  mediaVariant: a.props.get("prop.media-variant")!,
  media: flag(a, "part:part.media"),
  icon: flag(a, "part:part.icon"),
  content: flag(a, "part:part.content"),
  trigger: flag(a, "part:part.trigger"),
})

/** Present parts only; the icon only in icon media; the title and description only inside the content; the root's padding only with content or media (it has none otherwise). */
const applies = (a: CanonicalAssignment, part: string, property?: string) =>
  a.variables.get(`part:${part}`) !== false &&
  (part !== "part.root" || !property?.startsWith("padding") || flag(a, "part:part.content") || flag(a, "part:part.media")) &&
  (part !== "part.icon" || (flag(a, "part:part.media") && a.props.get("prop.media-variant") === "icon")) &&
  ((part !== "part.title" && part !== "part.description") || flag(a, "part:part.content"))

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/** Representative: the action equals a standalone Button (ghost, icon-xs) in the same attachment, at rest and hovered, in both color modes. */
export function attachmentScenarios(code: AttachmentCode) {
  const values: Record<string, unknown>[] = []
  const base: AttachmentShape = { state: "done", size: "default", orientation: "horizontal", mediaVariant: "icon", media: true, icon: true, content: true, trigger: false }
  for (const dark of [false, true]) {
    for (const hover of [false, true]) {
      const state = { dark, dir: "ltr", hover } as CodeState
      const m = code.elements(attachmentTree(code, base), state)
      const alone = code.elements({ tag: "div", classes: code.root("default", "horizontal"), attrs: { "data-slot": "attachment", "data-state": "done" }, children: [{ part: "part.x", tag: "button", classes: code.button("ghost", "icon-xs"), attrs: { type: "button", "data-slot": "button" }, children: [{ tag: "svg", classes: [] }] }] }, state)
      const differing = BUTTON_PROPERTIES.filter((p) => json(m, `part.action|${p}`) !== json(alone, `part.x|${p}`))
      values.push({ scenario: `action equals Button (ghost, icon-xs)${hover ? ", hovered" : ""}`, dark, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
    }
  }
  return { coverage: "representative", values }
}

export function attachmentCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: AttachmentCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: ATTACHMENT_PROPERTIES, labels: { noParts: "attachment", noStates: "rest" }, classes: () => [], tree: (a) => attachmentTree(code, attachmentShapeOf(a)), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream attachment.tsx with button.tsx) of one attachment as a composed tree (the root, the media and its icon or image, the content with the title and description, the actions with one action, the trigger), over every state, size, orientation and media variant, every combination of the media, icon, content and trigger, in both color modes and directions, at the canonical configuration. The action is a Button (a representative equality scenario). Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "The parts are children of the root in upstream's order; the trigger is a direct button child (has-[>a,>button]).",
    ],
    deferred: [
      { context: "focus-within", note: "The 1 px focus ring around the attachment (focus-within:ring-1 focus-within:ring-ring/50) needs :focus-within, which the evaluator does not read (OI-014); it is an accessibility requirement of the contract, verified in Step 7." },
      { context: "hover fill", note: "The muted hover fill with a direct link or button child (has-[>a,>button]:hover:bg-muted/50) is not evaluated: the evaluator does not read a :has() list of several relative children (:has(> a, > button)), so the rule is listed among the unsupported selectors (DSC-143); verified in the browser (Step 7)." },
      { context: "file lifecycle", note: "Uploading, processing, errors, previews, downloads and removal are the application's; the component presents the state it is given (runtime, Step 7)." },
    ],
    notes: [
      "The idle state's dashed border (border-dashed) is a border style, outside the property vocabulary; reported, not compared.",
      "The title's shimmer while uploading or processing is an animated text effect (the shimmer utility), outside the property vocabulary; it stops under reduced motion.",
      "Layout is not compared: the widths (min-w-40, w-24, w-30, the media's w-10, w-8, w-7 and full width), wrapping and truncation, the vertical actions' position, the trigger's absolute overlay, the image's aspect and fit.",
      "The content's tight leading (leading-tight, a unitless 1.25) is reported, not bound.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: attachmentScenarios(code),
    fixedParts: ATTACHMENT_FIXED_PARTS,
  }, options)
}

// Figma: Attachment draws the root, its media, title and description (nested instances and text);
// AttachmentMedia the media on its own.
const SET_PARTS: Record<string, readonly string[]> = {
  Attachment: ["part.root", "part.title", "part.description"],
  AttachmentMedia: ["part.media", "part.icon"],
}

const ROOT_TEXT = new Set(["foreground-color", "font-size"])

export const attachmentFigmaAdapter: FigmaParityAdapter = {
  properties: ATTACHMENT_PROPERTIES,
  unsupported: {
    "foreground-color": "Not observed for the media: its icon's color belongs to the nested Icon instance, which the capture does not read.",
    opacity: "Not observed: an image's dimming is not drawn on the media (its image fill is consumer content).",
  },
  labels: { noParts: "attachment", noStates: "rest" },
  // The root's text color and size (inherited by the title in code) are read from the title's text layer.
  observe: (o, part, property) => {
    if (part === "part.media" && (property === "foreground-color" || property === "opacity")) return undefined
    return figmaValue(o, part === "part.root" && ROOT_TEXT.has(property) ? "part.title" : part, property, { framePadding: true })
  },
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) ? "compare" : "skip"),
}

export const attachmentFigmaReport = (input: ComponentInputs) => figmaParityReport(input, attachmentFigmaAdapter)
