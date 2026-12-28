// Pagination parity adapters: the pinned upstream pagination.tsx and the read-only Figma Pagination
// sets and standalone components. PaginationLink is the Button component (button.tsx) rendered as an
// anchor: variant outline when active, ghost otherwise. Button owns the link's appearance (its
// contract and report); Pagination owns the content gap, the edge padding of previous and next and
// the ellipsis. Links equal to a standalone Button are checked as representative scenarios.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const PAGINATION_SOURCE = "apps/website/src/components/ui/pagination.tsx"
/** Upstream sources the Pagination evidence reads besides pagination.tsx (its cache key). */
export const PAGINATION_SOURCES = [BUTTON_SOURCE]

const PROPERTIES: [string, string][] = [
  ["part.content", "gap"],
  ["part.previous", "padding-inline-start"],
  ["part.next", "padding-inline-end"],
  ["part.ellipsis", "width"], ["part.ellipsis", "height"],
  ["part.ellipsis-icon", "icon-size"],
]
/** Button properties compared between a pagination link and a standalone Button. */
const BUTTON_PROPERTIES = ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight"]

export type PaginationCode = ComponentCode & { content: string[]; ellipsis: string[]; link: (variant: string, size: string, extra?: string) => string[] }

export async function loadPaginationCode(repo: string): Promise<PaginationCode> {
  const text = readFileSync(join(repo, PAGINATION_SOURCE), "utf8")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  const content = slotLiterals(text, PAGINATION_SOURCE, "pagination-content")
  const ellipsis = slotLiterals(text, PAGINATION_SOURCE, "pagination-ellipsis")
  const edge = (fn: string) => new RegExp(`function ${fn}[\\s\\S]*?className=\\{cn\\("([^"]+)", className\\)\\}`).exec(text)?.[1]
  const [previous, next] = [edge("PaginationPrevious"), edge("PaginationNext")]
  if (!previous || !next) throw new Error(`${PAGINATION_SOURCE}: no PaginationPrevious or PaginationNext class.`)
  // Button renders cn(buttonVariants({ variant, size, className })).
  const link = (variant: string, size: string, extra = "") => button.cn(button.build({ variant, size }).join(" "), extra)
  const lists = [content, ellipsis, ...["ghost", "outline"].flatMap((v) => Object.keys(button.variants.size!).map((s) => link(v, s))), link("ghost", "default", previous), link("ghost", "default", next)]
  const code = await componentCode(repo, lists, undefined, { composition: true })
  return { ...code, content, ellipsis, link: (v, s, extra) => link(v, s, extra === "previous" ? previous : extra === "next" ? next : "") }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

/** A pagination link as the Button renders it (an anchor with role=button). */
export function linkElement(code: PaginationCode, active: boolean, size: string, edge?: "previous" | "next", extra: Partial<ElementSpec> = {}): ElementSpec {
  return {
    tag: "a",
    classes: code.link(active ? "outline" : "ghost", size, edge),
    attrs: { "data-slot": "pagination-link", href: "#", role: "button", tabindex: "0", ...(active ? { "aria-current": "page", "data-active": "true" } : {}), ...(edge ? { "aria-label": `Go to ${edge} page` } : {}) },
    children: [{ tag: "svg", classes: [], attrs: { "data-icon": edge === "next" ? "inline-end" : "inline-start" } }],
    ...extra,
  }
}

/** Previous, a link, the ellipsis and next; links and the ellipsis present or not. */
export function paginationTree(code: PaginationCode, a: CanonicalAssignment): ElementSpec {
  const item = (child: ElementSpec): ElementSpec => ({ tag: "li", classes: [], attrs: { "data-slot": "pagination-item" }, children: [child] })
  const active = flag(a, "state:state.active")
  const focus = flag(a, "state:state.focus-visible")
  const items = [
    item(linkElement(code, false, "default", "previous", { part: "part.previous" })),
    ...(flag(a, "part:part.link") ? [item(linkElement(code, active, a.props.get("prop.size")!, undefined, { part: "part.link", ...(focus ? { focused: true } : {}) }))] : []),
    ...(flag(a, "part:part.ellipsis") ? [item({ part: "part.ellipsis", tag: "span", classes: code.ellipsis, attrs: { "aria-hidden": "true", "data-slot": "pagination-ellipsis" }, children: [{ part: "part.ellipsis-icon", tag: "svg", classes: [] }] })] : []),
    item(linkElement(code, false, "default", "next", { part: "part.next" })),
  ]
  return { part: "part.root", tag: "nav", classes: [], attrs: { role: "navigation", "aria-label": "pagination", "data-slot": "pagination" }, children: [{ part: "part.content", tag: "ul", classes: code.content, attrs: { "data-slot": "pagination-content" }, children: items }] }
}

const applies = (a: CanonicalAssignment, part: string) => (part === "part.ellipsis" || part === "part.ellipsis-icon" ? flag(a, "part:part.ellipsis") : true)

/** Representative scenarios: every link equals a standalone Button of the same variant and size (Button owns it); the edge links' padding by direction. */
export function paginationScenarios(code: PaginationCode) {
  const LTR = { dark: false, dir: "ltr" } as CodeState
  const sizes = ["default", "icon", "sm", "icon-sm"]
  const equal = [false, true].flatMap((active) =>
    sizes.map((size) => {
      const link = code.elements({ tag: "li", classes: [], children: [linkElement(code, active, size, undefined, { part: "part.item" })] }, LTR)
      // The same content (a leading icon) as the link: only the element and its attributes differ.
      const alone = code.elements({ tag: "div", classes: [], children: [{ part: "part.item", tag: "button", classes: code.link(active ? "outline" : "ghost", size), attrs: { "data-slot": "button" }, children: [{ tag: "svg", classes: [], attrs: { "data-icon": "inline-start" } }] }] }, LTR)
      const differing = BUTTON_PROPERTIES.filter((p) => JSON.stringify(link.get(`part.item|${p}`)?.value) !== JSON.stringify(alone.get(`part.item|${p}`)?.value))
      return { scenario: "link equals Button", variant: active ? "outline" : "ghost", size, status: differing.length ? "mismatch" : "match", ...(differing.length ? { differing } : {}) }
    }),
  )
  const px = (m: Map<string, { value?: unknown } | undefined>, k: string) => (m.get(k)?.value as { px?: number } | undefined)?.px ?? null
  const edges = (["ltr", "rtl"] as const).map((dir) => {
    const m = code.elements({ tag: "ul", classes: code.content, children: [linkElement(code, false, "default", "previous", { part: "part.previous" }), linkElement(code, false, "default", "next", { part: "part.next" })] }, { dark: false, dir } as CodeState)
    return { scenario: "edge padding", dir, status: "recorded", previous: [px(m, "part.previous|padding-inline-start"), px(m, "part.previous|padding-inline-end")], next: [px(m, "part.next|padding-inline-start"), px(m, "part.next|padding-inline-end")] }
  })
  return { coverage: "representative", values: [...equal, ...edges] }
}

export function paginationCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: PaginationCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "edges", noStates: "rest" }, classes: () => [], tree: (a) => paginationTree(code, a), applies, expectedFlags: ["dark", "focusVisible", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream pagination.tsx with button.tsx) of Pagination's own requirements (content gap, previous and next edge padding, the ellipsis) in a representative list (previous, a link, the ellipsis, next) over every link size, active state, presence of the link and ellipsis, hover and focus, as a composed tree. Links are the Button component: they are checked as equal to a standalone Button (representative scenarios); Button's report owns their appearance. Not routing, not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Links are anchors rendered by the Button component (nativeButton=false): role=button, aria-current=page and data-active when active.", "Viewport narrower than sm: the previous and next labels are hidden (sm:block is a media rule, not compared)."],
    deferred: [{ context: "navigation", note: "Link activation, href handling, the label shown from the sm breakpoint, and how a link with role=button is announced are runtime and assistive technology behavior (Step 7)." }],
    notes: ["pl-1.5! and pr-1.5! are physical (OI-002): see the right-to-left scenarios.", "Link sizes and the active state change only Button-owned properties here."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.previous", "part.next", "part.ellipsis-icon"] },
    representative: paginationScenarios(code),
  }, options)
}

const NESTED_EDGE = "PaginationPrevious and PaginationNext draw their link as a PaginationLink instance whose padding sits on a nested Button instance; the read-only capture keeps instances opaque, so the edge padding is not observable."

export const paginationFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: { "padding-inline-start": NESTED_EDGE, "padding-inline-end": NESTED_EDGE },
  labels: { noParts: "edges", noStates: "rest" },
  // The edge paddings are not observable in the snapshot (NESTED_EDGE): reported as unsupported.
  observe: (o, part, property) => ((part === "part.previous" || part === "part.next") && property.startsWith("padding-inline") ? undefined : figmaValue(o, part, property, { framePadding: true })),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

/** The parts each bound Figma set or standalone component draws. */
const SET_PARTS: Record<string, readonly string[]> = { PaginationContent: ["part.content"], PaginationEllipsis: ["part.ellipsis", "part.ellipsis-icon"], PaginationPrevious: ["part.previous"], PaginationNext: ["part.next"] }

export const paginationFigmaReport = (input: ComponentInputs) => figmaParityReport(input, paginationFigmaAdapter)
