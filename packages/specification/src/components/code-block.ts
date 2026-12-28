// Code Block parity adapters: the pinned upstream code-block.tsx (codeBlockVariants on the root,
// codeBlockLineVariants on CodeBlockLine, one class list each for the header, title, actions,
// content, code and footer, CodeBlockCopyButton rendering the Button component) and the read-only
// Figma Code Block sets. Floating actions are the actions placed directly in the root
// ([[data-slot=code-block]>&]:), line numbers the lines' ::before inside a numbered content
// (in-data-numbered:), markers the lines' ::after. Syntax colors are the highlighter's (lib/highlighter.tsx,
// Shiki): inline --shiki-light and --shiki-dark values, not design tokens.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const CODE_BLOCK_SOURCE = "apps/website/src/components/ui/code-block.tsx"
export const HIGHLIGHTER_SOURCE = "apps/website/src/lib/highlighter.tsx"
/** Upstream sources the Code Block evidence reads besides code-block.tsx (its cache key): the copy button renders Button; token spans are the highlighter's. */
export const CODE_BLOCK_SOURCES = [BUTTON_SOURCE, HIGHLIGHTER_SOURCE]

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
const INLINE = ["padding-inline-start", "padding-inline-end"]
export const CODE_BLOCK_PROPERTIES: [string, string][] = [
  ...pairs("part.root", "background-color", "foreground-color", "border-color", "border-width", "radius", "font-size", "ring-width", "ring-color"),
  ...pairs("part.header", "foreground-color", "gap", ...INLINE, "padding-block-start"),
  ...pairs("part.title", "foreground-color", "font-size", "font-weight"),
  ...pairs("part.icon", "icon-size"),
  ...pairs("part.actions", "gap", "opacity"),
  ...pairs("part.copy-button", "background-color", "ring-width", "ring-color"),
  ...pairs("part.content", ...INLINE, "padding-block-start", "padding-block-end"),
  ...pairs("part.line", "background-color", ...INLINE, "gap"),
  ...pairs("part.line-number", "foreground-color"),
  ...pairs("part.line-marker", "foreground-color"),
  ...pairs("part.footer", "foreground-color", "gap", ...INLINE, "padding-block-end"),
]
/** Button properties compared between the copy button and a standalone Button of its variant and size. */
const BUTTON_PROPERTIES = ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight"]

/** Parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const CODE_BLOCK_FIXED_PARTS = ["part.title", "part.icon", "part.copy-button"].map((id) => ({
  id,
  reason: "Consumer-composed: no compared declaration of code-block.tsx or button.tsx reads these parts' presence (the header's *:has-[>[data-slot=code-block-title]]:min-w-0 sets a minimum width, which is not compared; the floating actions' *:[button] rules style the buttons themselves), so the part's absence changes no compared value of another part (exhaustive independence test).",
}))

interface Lists { header: string[]; title: string[]; actions: string[]; content: string[]; code: string[]; footer: string[]; token: string[] }
export type CodeBlockCode = ComponentCode & Lists & { root: (variant: string) => string[]; line: (variant: string) => string[]; copy: string[]; button: (variant: string, size: string) => string[] }

/** The class list of an element whose className is a plain string literal (not cn): `data-slot="…"` then `className="…"`. */
const literalClasses = (text: string, file: string, pattern: RegExp) => {
  const m = pattern.exec(text)
  if (!m) throw new Error(`${file}: a class list cannot be read statically (${pattern}).`)
  return m[1]!.split(/\s+/).filter(Boolean)
}

export async function loadCodeBlockCode(repo: string): Promise<CodeBlockCode> {
  const text = readFileSync(join(repo, CODE_BLOCK_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, CODE_BLOCK_SOURCE, slot)
  const root = cvaOf(repo, CODE_BLOCK_SOURCE, "codeBlockVariants")
  const line = cvaOf(repo, CODE_BLOCK_SOURCE, "codeBlockLineVariants")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  // CodeBlockCopyButton renders <Button variant="ghost" size="icon-xs" className={cn(className)} />.
  const btn = (variant: string, size: string) => button.build({ variant, size })
  const lists: Lists = {
    header: s("code-block-header"),
    title: s("code-block-title"),
    actions: s("code-block-actions"),
    content: s("code-block-content"),
    code: literalClasses(text, CODE_BLOCK_SOURCE, /data-slot="code-block-code"\s+className="([^"]+)"/),
    footer: s("code-block-footer"),
    // A highlighted token: <span style={token.htmlStyle} className="text-(--shiki-light) dark:text-(--shiki-dark)">.
    token: literalClasses(readFileSync(join(repo, HIGHLIGHTER_SOURCE), "utf8"), HIGHLIGHTER_SOURCE, /<span[\s\S]*?className="([^"]+)"/),
  }
  const roots = ["default", "destructive"].map((variant) => root.build({ variant }))
  const lines = ["default", "highlighted", "added", "removed"].map((variant) => line.build({ variant }))
  const code = await componentCode(repo, [...roots, ...lines, ...Object.values(lists), btn("ghost", "icon-xs")], undefined, { composition: true, before: true, relations: true })
  return { ...code, ...lists, root: (variant) => root.build({ variant }), line: (variant) => line.build({ variant }), copy: btn("ghost", "icon-xs"), button: btn }
}

export interface CodeBlockShape {
  variant: string
  size: string
  lineVariant: string
  header: boolean
  actions: boolean
  footer: boolean
  focus: boolean
  copied: boolean
  numbered: boolean
  /** Fixed parts, present in the enumeration; the independence test removes each. */
  title?: boolean
  icon?: boolean
  copyButton?: boolean
}

/**
 * code-block > (header > (title > svg, actions > copy-button) | actions > copy-button, content
 * (pre) > code > line > line-content, footer). Without a header, the actions float as the root's
 * direct child (upstream's floating-actions composition).
 */
export function codeBlockTree(code: CodeBlockCode, s: CodeBlockShape): ElementSpec {
  const has = (x: boolean | undefined) => x !== false
  const copy: ElementSpec[] = has(s.copyButton) ? [{ part: "part.copy-button", tag: "button", classes: code.copy, attrs: { type: "button", "data-slot": "code-block-copy-button", ...(s.copied ? { "data-copied": "true" } : {}) }, children: [{ tag: "svg", classes: [] }] }] : []
  const actions: ElementSpec[] = s.actions ? [{ part: "part.actions", tag: "div", classes: code.actions, attrs: { "data-slot": "code-block-actions" }, children: copy }] : []
  return {
    part: "part.root", tag: "div", classes: code.root(s.variant), attrs: { "data-slot": "code-block", "data-variant": s.variant, "data-size": s.size },
    children: [
      ...(s.header
        ? [{
            part: "part.header", tag: "div", classes: code.header, attrs: { "data-slot": "code-block-header" },
            children: [...(has(s.title) ? [{ part: "part.title", tag: "div", classes: code.title, attrs: { "data-slot": "code-block-title" }, children: has(s.icon) ? [{ part: "part.icon", tag: "svg", classes: [] }] : [] }] : []), ...actions],
          }]
        : actions),
      {
        part: "part.content", tag: "pre", classes: code.content, attrs: { "data-slot": "code-block-content", dir: "ltr", tabindex: "0", ...(s.numbered ? { "data-numbered": "true" } : {}) }, ...(s.focus ? { focused: true } : {}),
        children: [{
          tag: "code", classes: code.code, attrs: { "data-slot": "code-block-code" },
          children: [{ part: "part.line", tag: "span", classes: code.line(s.lineVariant), attrs: { "data-slot": "code-block-line", "data-variant": s.lineVariant }, pseudo: { before: "part.line-number", after: "part.line-marker" }, children: [{ tag: "span", classes: ["min-w-0"], attrs: { "data-slot": "code-block-line-content" } }] }],
        }],
      },
      ...(s.footer ? [{ part: "part.footer", tag: "div", classes: code.footer, attrs: { "data-slot": "code-block-footer" } }] : []),
    ],
  }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const codeBlockShapeOf = (a: CanonicalAssignment): CodeBlockShape => ({
  variant: a.props.get("prop.variant")!,
  size: a.props.get("prop.size")!,
  lineVariant: a.props.get("prop.line-variant")!,
  header: flag(a, "part:part.header"),
  actions: flag(a, "part:part.actions"),
  footer: flag(a, "part:part.footer"),
  focus: flag(a, "state:state.focus-visible"),
  copied: flag(a, "state:state.copied"),
  numbered: flag(a, "state:state.numbered"),
})

const floating = (a: CanonicalAssignment) => flag(a, "part:part.actions") && !flag(a, "part:part.header")
/** Present parts only; the title, icon and actions' header placement only with a header; the floating additions only when floating; the number only when numbered; the marker only on added and removed lines; the line's gap only when numbered. */
const applies = (a: CanonicalAssignment, part: string, property?: string) =>
  a.variables.get(`part:${part}`) !== false &&
  ((part !== "part.title" && part !== "part.icon") || flag(a, "part:part.header")) &&
  (part !== "part.copy-button" || (flag(a, "part:part.actions") && floating(a))) &&
  (part !== "part.actions" || property !== "opacity" || floating(a)) &&
  (part !== "part.line-number" || flag(a, "state:state.numbered")) &&
  (part !== "part.line-marker" || ["added", "removed"].includes(a.props.get("prop.line-variant")!)) &&
  (part !== "part.line" || property !== "gap" || flag(a, "state:state.numbered"))

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/**
 * Representative: the copy button in the header equals a standalone Button (ghost, icon-xs), at
 * rest and hovered, in both color modes; a highlighted token span takes its inline light and dark
 * colors (stand-ins for Shiki's GitHub theme values), whatever the block's variant.
 */
export function codeBlockScenarios(code: CodeBlockCode) {
  const values: Record<string, unknown>[] = []
  const base: CodeBlockShape = { variant: "default", size: "default", lineVariant: "default", header: true, actions: true, footer: false, focus: false, copied: false, numbered: false }
  for (const dark of [false, true]) {
    for (const hover of [false, true]) {
      const state = { dark, dir: "ltr", hover } as CodeState
      const m = code.elements(codeBlockTree(code, base), state)
      // The standalone Button sits in the same header: at rest it inherits the header's muted color, as the copy button does.
      const alone = code.elements({ tag: "div", classes: code.root("default"), attrs: { "data-slot": "code-block" }, children: [{ tag: "div", classes: code.header, attrs: { "data-slot": "code-block-header" }, children: [{ part: "part.x", tag: "button", classes: code.button("ghost", "icon-xs"), attrs: { type: "button", "data-slot": "button" }, children: [{ tag: "svg", classes: [] }] }] }] }, state)
      const differing = BUTTON_PROPERTIES.filter((p) => json(m, `part.copy-button|${p}`) !== json(alone, `part.x|${p}`))
      values.push({ scenario: `copy button equals Button (ghost, icon-xs)${hover ? ", hovered" : ""}`, dark, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
    }
  }
  // Shiki writes hex values, which the static value evaluator does not parse; oklch stand-ins show the mechanism.
  const sample = { "--shiki-light": "oklch(0.58 0.2 20)", "--shiki-dark": "oklch(0.72 0.16 15)" }
  for (const variant of ["default", "destructive"]) {
    for (const dark of [false, true]) {
      const state = { dark, dir: "ltr" } as CodeState
      const token: ElementSpec = { part: "part.token", tag: "span", classes: code.token, style: sample }
      const tree = codeBlockTree(code, { ...base, variant, header: false, actions: false })
      const line = tree.children![0]!.children![0]!.children![0]!.children![0]!
      line.children = [token]
      const m = code.elements(tree, state)
      const color = (m.get("part.token|foreground-color")?.value as { color?: { space: string; components: number[] } } | undefined)?.color
      const expected = (dark ? sample["--shiki-dark"] : sample["--shiki-light"]).slice(6, -1).split(" ").map(Number)
      const same = color?.space === "oklch" && JSON.stringify(color.components) === JSON.stringify(expected)
      values.push({ scenario: `a highlighted token takes its inline ${dark ? "dark" : "light"} color (${variant})`, dark, status: same ? "same" : "differs" })
    }
  }
  return { coverage: "representative", values }
}

export function codeBlockCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: CodeBlockCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: CODE_BLOCK_PROPERTIES, labels: { noParts: "code block", noStates: "rest" }, classes: () => [], tree: (a) => codeBlockTree(code, codeBlockShapeOf(a)), applies, expectedFlags: ["dark", "focusVisible"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream code-block.tsx with button.tsx and the highlighter's token class) of one code block as a composed tree (the root, the header with the title, its icon and the actions, or floating actions, the copy button, the content's pre, code element and one line with its ::before number and ::after marker, the footer), over every variant, size and line variant, every combination of the header, actions and footer, focused or not, copied or not, numbered or not, in both color modes and directions, at the canonical configuration. Code content is one representative line; the copy button is a Button (a representative equality scenario); syntax colors are the highlighter's (a representative scenario). Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "The parts are children of the root in upstream's order; with no header, the actions are the root's direct child (floating), as upstream's floating-actions example places them.",
      "One line represents every line: the lines' classes do not depend on their position or text.",
    ],
    deferred: [
      { context: "floating reveal", note: "Floating actions are transparent at rest (opacity-0) and revealed while focus is within the block (group-focus-within/code-block:opacity-100), both compared (the relations reading, Step 6f-5a): the focused state (the content holding keyboard focus) reveals them, as any focus within the block, the copy button's included, does. Their reveal on hover (group-hover/code-block:, hover is not a Code Block state) and for coarse pointers (pointer-coarse:, listed among the unsupported selectors) are verified in the browser (Step 7)." },
      { context: "floating geometry", note: "The floating actions' position (absolute at the top end corner, end-2 top-2, z-10, m-0) is read as declarations, not as resolved geometry; overlap with the code is verified in the browser (Step 7)." },
      { context: "generated content", note: "The line numbers (content: counter(line), counter-increment and counter-reset from startLine) and the + and − markers are generated content; their color is compared, their text and the counter values are not (Step 7). The supports-[content:counter(line)_/_''] fallback that hides them from assistive technology is an @supports rule, listed among the unsupported selectors." },
      { context: "scrolling", note: "Horizontal scrolling, the scroll fades (scroll-fade-x, scroll-fade-y under @supports animation-timeline) and wrapping (data-wrap: whitespace-pre-wrap, wrap-break-word) are layout, not compared; verified in the browser (Step 7)." },
      { context: "syntax highlighting", note: "Token colors come from the highlighter's inline --shiki-light and --shiki-dark values (Shiki 4.6.0, GitHub light and dark themes, written as hex), not from design tokens; only the mechanism is checked, with oklch stand-ins (the static value evaluator does not parse hex; a representative scenario). Contrast and theme changes are verified in the browser (Step 7)." },
      { context: "copy", note: "Copying (the Clipboard API), the copied state's timeout, the icon swap and the live region's announcement are runtime behavior (Step 7); the copied state changes no compared declaration." },
    ],
    notes: [
      "The content's monospace font (font-mono) and its relaxed leading (leading-relaxed, a unitless 1.625) are reported, not bound: the font family is outside the property vocabulary and the leading has no token.",
      "Code is always left to right (dir=ltr on the content), so its paddings are logical and its text direction is fixed; the header and footer follow the document's direction.",
      "The block's padding below the content follows CSS order: the small size's block padding (py-2.5) comes after the footer's pb-2 at equal specificity and wins.",
      "The right-to-left space reversal (&:where([dir=\"rtl\"], [dir=\"rtl\"] *)) is listed among the unsupported selectors; it reverses spacing, which is not compared here.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.line-number", "part.line-marker"] },
    representative: codeBlockScenarios(code),
    fixedParts: CODE_BLOCK_FIXED_PARTS,
  }, options)
}

// Figma: CodeBlock draws the root and, as nested instances, the header, content, footer and floating
// actions (their frames' padding and gap are read; their text is not); the part sets draw the rest.
const SET_PARTS: Record<string, readonly string[]> = {
  CodeBlock: ["part.root", "part.header", "part.content", "part.footer", "part.actions"],
  CodeBlockHeader: ["part.header", "part.actions"],
  CodeBlockTitle: ["part.title", "part.icon"],
  CodeBlockActions: ["part.actions"],
  CodeBlockCopyButton: ["part.copy-button"],
  CodeBlockContent: ["part.content"],
  CodeBlockLine: ["part.line", "part.line-number", "part.line-marker"],
  CodeBlockFooter: ["part.footer"],
}
/** Text properties of frames that hold no text layer of their own in Figma. */
const FRAME_TEXT = new Set(["foreground-color", "font-size"])

export const codeBlockFigmaAdapter: FigmaParityAdapter = {
  properties: CODE_BLOCK_PROPERTIES,
  unsupported: {
    "foreground-color": "Not observed for the root, header and footer: their text belongs to nested instances or slot content, which the capture does not read.",
    "font-size": "Not observed for the root: its text belongs to nested instances.",
    "ring-width": "Not observed for the root: Figma draws no focused content.",
    "ring-color": "Not observed for the root: Figma draws no focused content.",
  },
  labels: { noParts: "code block", noStates: "rest" },
  observe: (o, part, property) => {
    if ((part === "part.root" || part === "part.header" || part === "part.footer") && FRAME_TEXT.has(property)) return undefined
    if (part === "part.root" && property.startsWith("ring-")) return undefined
    // The floating copy button's ring is drawn as a 1 px stroke on its Button instance.
    return figmaValue(o, part, property, { framePadding: true, ringFromStroke: ["part.copy-button"] })
  },
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) ? "compare" : "skip"),
}

export const codeBlockFigmaReport = (input: ComponentInputs) => figmaParityReport(input, codeBlockFigmaAdapter)
