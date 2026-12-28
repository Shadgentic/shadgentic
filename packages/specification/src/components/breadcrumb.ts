// Breadcrumb parity adapters: the pinned upstream breadcrumb.tsx (a nav, an ordered list, items,
// links rendered through Base UI useRender, the current page, separators with a chevron by default
// and the ellipsis) and the read-only Figma Breadcrumb sets and standalone components. The route
// hierarchy is consumer data: the enumeration evaluates a representative trail (a link, a
// separator, the ellipsis, a separator, the page) over the presence of each optional part.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const BREADCRUMB_SOURCE = "apps/website/src/components/ui/breadcrumb.tsx"

const PROPERTIES: [string, string][] = [
  ["part.list", "gap"], ["part.list", "font-size"], ["part.list", "line-height"], ["part.list", "foreground-color"],
  ["part.item", "gap"],
  ["part.link", "foreground-color"],
  ["part.page", "foreground-color"], ["part.page", "font-weight"],
  ["part.separator-icon", "icon-size"],
  ["part.ellipsis", "width"], ["part.ellipsis", "height"],
  ["part.ellipsis-icon", "icon-size"],
]

export type BreadcrumbCode = ComponentCode & { list: string[]; item: string[]; link: string[]; page: string[]; separator: string[]; ellipsis: string[] }

export async function loadBreadcrumbCode(repo: string): Promise<BreadcrumbCode> {
  const text = readFileSync(join(repo, BREADCRUMB_SOURCE), "utf8")
  const list = slotLiterals(text, BREADCRUMB_SOURCE, "breadcrumb-list")
  const item = slotLiterals(text, BREADCRUMB_SOURCE, "breadcrumb-item")
  // BreadcrumbLink merges its classes through Base UI mergeProps (data-slot comes from useRender state).
  const link = /className: cn\("([^"]+)", className\)/.exec(text)?.[1]?.split(/\s+/)
  if (!link) throw new Error(`${BREADCRUMB_SOURCE}: no BreadcrumbLink class list.`)
  const page = slotLiterals(text, BREADCRUMB_SOURCE, "breadcrumb-page")
  const separator = slotLiterals(text, BREADCRUMB_SOURCE, "breadcrumb-separator")
  const ellipsis = slotLiterals(text, BREADCRUMB_SOURCE, "breadcrumb-ellipsis")
  const code = await componentCode(repo, [list, item, link, page, separator, ellipsis], undefined, { composition: true })
  return { ...code, list, item, link, page, separator, ellipsis }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

export interface TrailShape {
  link: boolean
  separators: boolean
  ellipsis: boolean
  page: boolean
}

/** A trail: a link, a separator, the ellipsis, a separator and the page, each present or not. */
export function breadcrumbTree(code: BreadcrumbCode, s: TrailShape): ElementSpec {
  const item = (child: ElementSpec, first = false): ElementSpec => ({ ...(first ? { part: "part.item" } : {}), tag: "li", classes: code.item, attrs: { "data-slot": "breadcrumb-item" }, children: [child] })
  const separator = (evaluated: boolean): ElementSpec => ({ ...(evaluated ? { part: "part.separator" } : {}), tag: "li", classes: code.separator, attrs: { "data-slot": "breadcrumb-separator", role: "presentation", "aria-hidden": "true" }, children: [{ ...(evaluated ? { part: "part.separator-icon" } : {}), tag: "svg", classes: [] }] })
  const items: ElementSpec[] = []
  if (s.link) items.push(item({ part: "part.link", tag: "a", classes: code.link, attrs: { "data-slot": "breadcrumb-link", href: "/" } }, true))
  if (s.separators) items.push(separator(true))
  if (s.ellipsis) items.push(item({ part: "part.ellipsis", tag: "span", classes: code.ellipsis, attrs: { "data-slot": "breadcrumb-ellipsis", role: "presentation", "aria-hidden": "true" }, children: [{ part: "part.ellipsis-icon", tag: "svg", classes: [] }] }, !s.link))
  if (s.separators && s.ellipsis) items.push(separator(false))
  // The page is always an item; without a link or the ellipsis it is the evaluated item.
  items.push(item(s.page ? { part: "part.page", tag: "span", classes: code.page, attrs: { "data-slot": "breadcrumb-page", role: "link", "aria-disabled": "true", "aria-current": "page" } } : { tag: "span", classes: [] }, !s.link && !s.ellipsis))
  return { part: "part.root", tag: "nav", classes: [], attrs: { "aria-label": "breadcrumb", "data-slot": "breadcrumb" }, children: [{ part: "part.list", tag: "ol", classes: code.list, attrs: { "data-slot": "breadcrumb-list" }, children: items }] }
}

const shape = (a: CanonicalAssignment): TrailShape => ({ link: flag(a, "part:part.link"), separators: flag(a, "part:part.separator"), ellipsis: flag(a, "part:part.ellipsis"), page: flag(a, "part:part.page") })

/** A part's values exist only when it is present; the icons follow their containers. */
const applies = (a: CanonicalAssignment, part: string) => {
  const s = shape(a)
  return part === "part.link" ? s.link : part === "part.page" ? s.page : part === "part.separator-icon" ? s.separators : part === "part.ellipsis" || part === "part.ellipsis-icon" ? s.ellipsis : true
}

/** Representative scenarios: trails of one to five items (the separator count follows the items). */
export function breadcrumbScenarios(code: BreadcrumbCode) {
  return [1, 2, 3, 5].map((count) => {
    const items: ElementSpec[] = []
    for (let i = 0; i < count; i++) {
      if (i > 0) items.push({ tag: "li", classes: code.separator, attrs: { "data-slot": "breadcrumb-separator" }, children: [{ tag: "svg", classes: [] }] })
      items.push({ tag: "li", classes: code.item, attrs: { "data-slot": "breadcrumb-item" }, children: [i === count - 1 ? { part: "part.page", tag: "span", classes: code.page, attrs: { "aria-current": "page" } } : { tag: "a", classes: code.link }] })
    }
    const m = code.elements({ tag: "nav", classes: [], children: [{ part: "part.list", tag: "ol", classes: code.list, children: items }] }, { dark: false, dir: "ltr" } as CodeState)
    const px = (k: string) => (m.get(k)?.value as { px?: number } | undefined)?.px ?? null
    return { scenario: "trail length", items: count, separators: Math.max(0, count - 1), status: "recorded", listGap: px("part.list|gap"), pageWeight: (m.get("part.page|font-weight")?.value as { n?: number } | undefined)?.n ?? null }
  })
}

export function breadcrumbCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: BreadcrumbCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "trail", noStates: "rest" }, classes: () => [], tree: (a) => breadcrumbTree(code, shape(a)), applies, expectedFlags: ["dark", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream breadcrumb.tsx) of a representative trail (a link, a separator, the ellipsis, a separator, the page) over every presence of the link, separators, ellipsis and page and the hover state, as a composed tree. Trail lengths are representative scenarios. Not routing, not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 useRender (installed; OI-011): BreadcrumbLink renders an anchor with data-slot=breadcrumb-link.", "Hover-capable device: rules inside @media (hover: hover) apply when hovered."],
    deferred: [{ context: "navigation", note: "Link activation, router links (render prop), aria-current announcement and the landmark are runtime and assistive technology behavior (Step 7)." }],
    notes: ["The link's color at rest is inherited from the list (text-muted-foreground). The separator's chevron points right in both directions (no class depends on direction)."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.separator-icon", "part.ellipsis-icon"] },
    representative: { coverage: "representative", values: breadcrumbScenarios(code) },
  }, options)
}

const TWO_RANGES = "The list's text in Figma binds two variables (a primitive and the breadcrumb style) to its ranges; one value cannot be decided from the snapshot."

export const breadcrumbFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: { "font-size": TWO_RANGES, "line-height": TWO_RANGES },
  labels: { noParts: "trail", noStates: "rest" },
  // The list's text has no single decidable size (TWO_RANGES): reported as unsupported.
  observe: (o, part, property) => (part === "part.list" && (property === "font-size" || property === "line-height") ? undefined : figmaValue(o, part, property)),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

/** The parts each bound Figma set or standalone component draws. */
const SET_PARTS: Record<string, readonly string[]> = { BreadcrumbList: ["part.list"], BreadcrumbLink: ["part.link"], BreadcrumbPage: ["part.page"], BreadcrumbSeparator: ["part.separator-icon"], BreadcrumbEllipsis: ["part.ellipsis", "part.ellipsis-icon"] }

export const breadcrumbFigmaReport = (input: ComponentInputs) => figmaParityReport(input, breadcrumbFigmaAdapter)
