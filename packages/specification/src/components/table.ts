// Table parity adapters: the pinned upstream table.tsx (a scroll container and a native table with
// thead, tbody, tfoot, tr, th, td and caption) and the read-only Figma Table sets and standalone
// components. Rows and cells are consumer data: the enumeration evaluates the first of two body
// rows in a representative table (a header row, two body rows, a footer row, a caption) over row
// states and the presence of the header, footer and caption; row borders by position are
// representative scenarios. Sorting, filtering and selection logic are not part of Table.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const TABLE_SOURCE = "apps/website/src/components/ui/table.tsx"

const PROPERTIES: [string, string][] = [
  ["part.root", "font-size"], ["part.root", "line-height"],
  ["part.row", "border-block-end-width"], ["part.row", "border-color"], ["part.row", "background-color"],
  ["part.head", "height"], ["part.head", "padding-inline-start"], ["part.head", "padding-inline-end"], ["part.head", "font-weight"], ["part.head", "foreground-color"],
  ["part.cell", "padding-inline-start"], ["part.cell", "padding-inline-end"], ["part.cell", "padding-block"],
  ["part.footer", "background-color"], ["part.footer", "border-block-start-width"], ["part.footer", "font-weight"],
  ["part.caption", "font-size"], ["part.caption", "foreground-color"],
]

type Lists = Record<"container" | "table" | "header" | "body" | "footer" | "row" | "head" | "cell" | "caption", string[]>
export type TableCode = ComponentCode & Lists

export async function loadTableCode(repo: string): Promise<TableCode> {
  const text = readFileSync(join(repo, TABLE_SOURCE), "utf8")
  const container = /data-slot="table-container"\s*className="([^"]+)"/.exec(text)?.[1]?.split(/\s+/)
  if (!container) throw new Error(`${TABLE_SOURCE}: no container class list.`)
  const lists: Lists = { container, table: slotLiterals(text, TABLE_SOURCE, "table"), header: slotLiterals(text, TABLE_SOURCE, "table-header"), body: slotLiterals(text, TABLE_SOURCE, "table-body"), footer: slotLiterals(text, TABLE_SOURCE, "table-footer"), row: slotLiterals(text, TABLE_SOURCE, "table-row"), head: slotLiterals(text, TABLE_SOURCE, "table-head"), cell: slotLiterals(text, TABLE_SOURCE, "table-cell"), caption: slotLiterals(text, TABLE_SOURCE, "table-caption") }
  const code = await componentCode(repo, Object.values(lists), undefined, { composition: true })
  return { ...code, ...lists }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

export interface TableShape {
  header: boolean
  footer: boolean
  caption: boolean
  bodyRows: number
  /** The evaluated row: ["header" | "body" | "footer", index]. */
  at?: [string, number]
  selected?: boolean
  expanded?: boolean
}

/** A table as the upstream module renders it; the evaluated row carries the row and cell parts. */
export function tableTree(code: TableCode, s: TableShape): ElementSpec {
  const row = (section: string, i: number, cell: "head" | "cell"): ElementSpec => {
    const evaluated = s.at?.[0] === section && s.at[1] === i
    return {
      ...(evaluated ? { part: "part.row" } : {}),
      tag: "tr",
      classes: code.row,
      attrs: { "data-slot": "table-row", ...(evaluated && s.selected ? { "data-state": "selected" } : {}) },
      children: [{ ...(evaluated || (section === "header" && i === 0) ? { part: cell === "head" ? "part.head" : "part.cell" } : {}), tag: cell === "head" ? "th" : "td", classes: cell === "head" ? code.head : code.cell, attrs: { "data-slot": cell === "head" ? "table-head" : "table-cell" }, children: evaluated && s.expanded ? [{ tag: "button", classes: [], attrs: { "aria-expanded": "true" } }] : [] }],
    }
  }
  const table: ElementSpec[] = [
    ...(s.header ? [{ part: "part.header", tag: "thead", classes: code.header, attrs: { "data-slot": "table-header" }, children: [row("header", 0, "head")] }] : []),
    { part: "part.body", tag: "tbody", classes: code.body, attrs: { "data-slot": "table-body" }, children: Array.from({ length: s.bodyRows }, (_, i) => row("body", i, "cell")) },
    ...(s.footer ? [{ part: "part.footer", tag: "tfoot", classes: code.footer, attrs: { "data-slot": "table-footer" }, children: [row("footer", 0, "cell")] }] : []),
    ...(s.caption ? [{ part: "part.caption", tag: "caption", classes: code.caption, attrs: { "data-slot": "table-caption" } }] : []),
  ]
  return { part: "part.container", tag: "div", classes: code.container, attrs: { "data-slot": "table-container" }, children: [{ part: "part.root", tag: "table", classes: code.table, attrs: { "data-slot": "table" }, children: table }] }
}

export function tableAssignmentTree(code: TableCode, a: CanonicalAssignment): ElementSpec {
  return tableTree(code, { header: flag(a, "part:part.header"), footer: flag(a, "part:part.footer"), caption: flag(a, "part:part.caption"), bodyRows: 2, at: ["body", 0], selected: flag(a, "state:state.selected"), expanded: flag(a, "state:state.expanded") })
}

/** Header cells exist with the header; the footer and caption when present. */
const applies = (a: CanonicalAssignment, part: string) => (part === "part.head" ? flag(a, "part:part.header") : part === "part.footer" || part === "part.caption" ? flag(a, `part:${part}`) : true)

const px = (v: { value?: { kind: string; px?: number; n?: number } } | undefined) => (v?.value?.kind === "length" ? v.value.px : v?.value?.kind === "number" && v.value.n === 0 ? 0 : v?.value ? JSON.stringify(v.value) : null)

/** Representative scenarios: the row border by section and position (body counts one to three). */
export function tableScenarios(code: TableCode) {
  const LTR = { dark: false, dir: "ltr" } as CodeState
  const values: Record<string, unknown>[] = []
  for (const bodyRows of [1, 2, 3])
    for (const [section, count] of [["header", 1], ["body", bodyRows], ["footer", 1]] as const)
      for (let i = 0; i < count; i++) {
        const m = code.elements(tableTree(code, { header: true, footer: true, caption: false, bodyRows, at: [section, i] }), LTR)
        values.push({ scenario: "row border", bodyRows, section, index: i, status: "recorded", borderBlockEnd: px(m.get("part.row|border-block-end-width")) })
      }
  return { coverage: "representative", values }
}

export function tableCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: TableCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "body", noStates: "rest" }, classes: () => [], tree: (a) => tableAssignmentTree(code, a), applies, expectedFlags: ["dark", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream table.tsx) of a representative table (a header row, two body rows, a footer row, a caption) with the first body row evaluated, over every presence of the header, footer and caption and combination of hover, selected and expanded rows, as a composed tree. Row borders by section and position are representative scenarios. Not sorting, filtering or selection logic, not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "A selected row is the consumer's data-state=selected; an expanded row contains a control with aria-expanded=true.", "Hover-capable device: rules inside @media (hover: hover) apply when hovered."],
    deferred: [{ context: "table semantics", note: "Header associations (scope, headers), the caption as the table's name, and horizontal scrolling of the container are runtime and assistive technology behavior (Step 7)." }],
    notes: ["text-left on header cells is physical (OI-002). Cell alignment, whitespace and the checkbox column's padding ([&:has([role=checkbox])]:pr-0) are layout or consumer composition.", "The caption's margin (mt-4) and caption-bottom are layout."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: tableScenarios(code),
  }, options)
}

export const tableFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "body", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true }),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

/** The parts each bound Figma set or standalone component draws. */
const SET_PARTS: Record<string, readonly string[]> = { TableRow: ["part.row"], TableHead: ["part.head"], TableCell: ["part.cell"], TableFooter: ["part.footer"], TableCaption: ["part.caption"] }

export const tableFigmaReport = (input: ComponentInputs) => figmaParityReport(input, tableFigmaAdapter)
