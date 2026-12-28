// Chart parity adapters: the pinned upstream chart.tsx (the container's cn(…) class list with its
// descendant rules on Recharts' generated SVG classes, and the tooltip and legend content's string and
// object-keyed class literals, read from the source) over recharts 3.8.0, which renders the tooltip and
// legend content inside its own wrappers, and the read-only Figma Chart sets. Chart types, data, series
// colors (inline custom properties from the payload) and Recharts' geometry are the consumer's and
// Recharts'; no chart geometry is computed.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const CHART_SOURCE = "apps/website/src/components/ui/chart.tsx"
/** Upstream sources the Chart evidence reads besides chart.tsx (its cache key): none; it composes no component. */
export const CHART_SOURCES: string[] = []
/** The library the component renders: its installed version is in the evidence key. */
export const CHART_PACKAGES = ["recharts"]

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
export const CHART_PROPERTIES: [string, string][] = [
  ...pairs("part.root", "font-size"),
  ...pairs("part.tooltip", "background-color", "border-color", "border-width", "radius", "padding-inline-start", "padding-inline-end", "padding-block", "gap", "font-size"),
  ...pairs("part.tooltip-label", "font-weight"),
  ...pairs("part.tooltip-item", "gap"),
  ...pairs("part.tooltip-indicator", "width", "height", "radius"),
  ...pairs("part.tooltip-icon", "icon-size", "foreground-color"),
  ...pairs("part.tooltip-name", "foreground-color"),
  ...pairs("part.tooltip-value", "foreground-color", "font-weight"),
  ...pairs("part.legend", "gap", "padding-block-start", "padding-block-end"),
  ...pairs("part.legend-item", "gap"),
  ...pairs("part.legend-indicator", "width", "height", "radius"),
  ...pairs("part.legend-icon", "icon-size", "foreground-color"),
]

/**
 * The tooltip and legend content render no part attribute, so their parts are not mapped by a selector
 * and the enumeration assumes them present. The tree renders what chart.tsx renders for a typical
 * configuration: a first series with its indicator or color square, and a second with a configured
 * icon; the hide props are representative scenarios.
 */
export const CHART_ASSUMED_PRESENT = ["part.tooltip", "part.tooltip-label", "part.tooltip-item", "part.tooltip-indicator", "part.tooltip-icon", "part.tooltip-name", "part.tooltip-value", "part.legend", "part.legend-item", "part.legend-indicator", "part.legend-icon"]
/** Parts a removal takes with it (descendants in the tree): the independence test excludes them. */
export const CHART_DESCENDANTS: Record<string, string[]> = {
  "part.tooltip": ["part.tooltip-label", "part.tooltip-item", "part.tooltip-indicator", "part.tooltip-icon", "part.tooltip-name", "part.tooltip-value"],
  "part.tooltip-item": ["part.tooltip-indicator", "part.tooltip-icon", "part.tooltip-name", "part.tooltip-value"],
  "part.legend": ["part.legend-item", "part.legend-indicator", "part.legend-icon"],
  "part.legend-item": ["part.legend-indicator", "part.legend-icon"],
}

const split = (s: string) => s.split(/\s+/).filter(Boolean)
/** The one string literal of chart.tsx containing every marker (the tooltip and legend content have no data-slot to read by). */
function literal(text: string, ...markers: string[]): string[] {
  const hits = [...text.matchAll(/"([^"\n]*)"/g)].map((m) => m[1]!).filter((s) => markers.every((k) => split(s).includes(k)))
  if (hits.length !== 1) throw new Error(`${CHART_SOURCE}: expected one class literal with ${markers.join(" ")}, found ${hits.length}.`)
  return split(hits[0]!)
}
/** An object-keyed class literal of cn({ "<classes>": <condition> }). */
function keyed(text: string, condition: string): string[] {
  const m = new RegExp(`"([^"]+)":\\s*${condition.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).exec(text)
  if (!m) throw new Error(`${CHART_SOURCE}: no class literal for ${condition}.`)
  return split(m[1]!)
}

/** The name span's class literal, found by what it renders (its classes are free to change). */
function nameSpan(text: string): string[] {
  const hits = [...text.matchAll(/<span className="([^"]*)">\s*\{itemConfig\?\.label \?\? item\.name\}/g)]
  if (hits.length !== 1) throw new Error(`${CHART_SOURCE}: expected one name span, found ${hits.length}.`)
  return split(hits[0]![1]!)
}

interface Lists {
  root: string[]; tooltip: string[]; label: string[]; itemGrid: string[]; item: string[]; itemDot: string[]
  indicator: string[]; indicatorBy: Record<string, string[]>; nestedDashed: string[]; body: string[]; nameColumn: string[]; name: string[]; value: string[]
  legend: string[]; legendTop: string[]; legendBottom: string[]; legendItem: string[]; legendSquare: string[]
}
export type ChartCode = ComponentCode & Lists & {
  /** chart.tsx merges its conditional classes with cn (the installed cn): the row's items-center replaces items-stretch. */
  cn: (...classes: string[][]) => string[]
}

export async function loadChartCode(repo: string): Promise<ChartCode> {
  const text = readFileSync(join(repo, CHART_SOURCE), "utf8")
  const lists: Lists = {
    root: slotLiterals(text, CHART_SOURCE, "chart"),
    tooltip: literal(text, "min-w-32", "shadow-xl"),
    label: ["font-medium"],
    itemGrid: ["grid", "gap-1.5"],
    item: literal(text, "flex", "w-full", "flex-wrap", "items-stretch"),
    itemDot: ["items-center"],
    indicator: literal(text, "shrink-0", "bg-(--color-bg)"),
    indicatorBy: { dot: keyed(text, 'indicator === "dot"'), line: keyed(text, 'indicator === "line"'), dashed: keyed(text, 'indicator === "dashed",') },
    nestedDashed: keyed(text, 'nestLabel && indicator === "dashed"'),
    body: literal(text, "flex", "flex-1", "justify-between", "leading-none"),
    nameColumn: ["grid", "gap-1.5"],
    name: nameSpan(text),
    value: literal(text, "font-mono", "tabular-nums"),
    legend: literal(text, "flex", "items-center", "justify-center", "gap-4"),
    legendTop: ["pb-3"],
    legendBottom: ["pt-3"],
    legendItem: literal(text, "flex", "items-center", "gap-1.5"),
    legendSquare: literal(text, "h-2", "w-2", "shrink-0"),
  }
  // Short literals that occur more than once, and inline ternaries, are checked against the source rather than searched for.
  for (const [k, v, count] of [["label", 'cn("font-medium", labelClassName)', 2], ["itemGrid and nameColumn", '"grid gap-1.5"', 2], ["legend side", 'verticalAlign === "top" ? "pb-3" : "pt-3"', 1], ["itemDot", 'indicator === "dot" && "items-center"', 1]] as const)
    if (text.split(v).length - 1 !== count) throw new Error(`${CHART_SOURCE}: ${k} (${v}) found ${text.split(v).length - 1} times, expected ${count}.`)
  const tools = codeTools(repo)
  const cn = (...classes: string[][]) => split(tools.cn(...classes.map((c) => c.join(" "))))
  const merged = [cn(lists.item, lists.itemDot), ...["dot", "line", "dashed"].flatMap((k) => [cn(lists.indicator, lists.indicatorBy[k]!), cn(lists.indicator, lists.indicatorBy[k]!, lists.nestedDashed)])]
  const code = await componentCode(repo, [...Object.values(lists).filter(Array.isArray), ...Object.values(lists.indicatorBy), ...merged] as string[][], undefined, { composition: true })
  return { ...code, ...lists, cn }
}

export interface ChartShape {
  indicator: string
  verticalAlign: string
  /** hideLabel and hideIndicator inverted; hideIcon replaces configured icons with color squares in the legend. */
  label: boolean
  tooltipIndicator: boolean
  hideIcon?: boolean
  /** Series without an icon (the first carries the parts), then one series with a configured icon (none when 0). */
  series?: number
  iconSeries?: number
  /** Fixed parts, present in the enumeration; the independence test removes each (keyed by part id). */
  absent?: ReadonlySet<string>
}

/**
 * chart (data-chart) > (recharts-wrapper > recharts-surface (svg), recharts-tooltip-wrapper > tooltip >
 * (label, grid > item… > (indicator | icon, body > (column > (nested label, name), value))),
 * recharts-legend-wrapper > legend > item… > (square | icon, label text)). Recharts' wrappers and
 * surface carry only Recharts' classes; their geometry is not modeled.
 */
export function chartTree(code: ChartCode, s: ChartShape): ElementSpec {
  const has = (part: string) => !s.absent?.has(part)
  const plain = s.series ?? 1
  const icons = s.iconSeries ?? 1
  const n = plain + icons
  const nest = n === 1 && s.indicator !== "dot"
  const label = (): ElementSpec[] => (s.label && has("part.tooltip-label") ? [{ part: "part.tooltip-label", tag: "div", classes: code.label }] : [])
  const icon = (part: string | undefined): ElementSpec => ({ ...(part ? { part } : {}), tag: "svg", classes: ["lucide"], attrs: { "aria-hidden": "true" } })
  const rows = Array.from({ length: n }, (_, i): ElementSpec => {
    const first = i === 0
    const iconRow = i >= plain
    const lead: ElementSpec[] = iconRow
      ? [icon(i === plain && has("part.tooltip-icon") ? "part.tooltip-icon" : undefined)]
      : s.tooltipIndicator && (!first || has("part.tooltip-indicator"))
        ? [{ ...(first ? { part: "part.tooltip-indicator" } : {}), tag: "div", classes: code.cn(code.indicator, code.indicatorBy[s.indicator]!, nest && s.indicator === "dashed" ? code.nestedDashed : []), attrs: { style: "--color-bg: var(--color-desktop); --color-border: var(--color-desktop)" } }]
        : []
    const named = (part: string, e: ElementSpec): ElementSpec[] => (first ? (has(part) ? [{ part, ...e }] : []) : [e])
    return {
      ...(first && has("part.tooltip-item") ? { part: "part.tooltip-item" } : {}), tag: "div", classes: code.cn(code.item, s.indicator === "dot" ? code.itemDot : []),
      children: [
        ...lead,
        { tag: "div", classes: code.cn(code.body, [nest ? "items-end" : "items-center"]), children: [
          { tag: "div", classes: code.nameColumn, children: [...(nest ? label() : []), ...named("part.tooltip-name", { tag: "span", classes: code.name })] },
          ...named("part.tooltip-value", { tag: "span", classes: code.value }),
        ] },
      ],
    }
  })
  const legendItems = Array.from({ length: n }, (_, i): ElementSpec => {
    const first = i === 0
    const iconItem = i >= plain && !s.hideIcon
    const lead: ElementSpec[] = iconItem
      ? [icon(i === plain && has("part.legend-icon") ? "part.legend-icon" : undefined)]
      : first && !has("part.legend-indicator") ? [] : [{ ...(first ? { part: "part.legend-indicator" } : {}), tag: "div", classes: code.legendSquare, attrs: { style: "background-color: var(--color-desktop)" } }]
    return { ...(first && has("part.legend-item") ? { part: "part.legend-item" } : {}), tag: "div", classes: code.legendItem, children: lead }
  })
  const tooltip: ElementSpec[] = has("part.tooltip")
    ? [{ tag: "div", classes: ["recharts-tooltip-wrapper"], children: [{ part: "part.tooltip", tag: "div", classes: code.tooltip, children: [
        ...(nest ? [] : label()),
        { tag: "div", classes: code.itemGrid, children: rows },
      ] }] }]
    : []
  const legend: ElementSpec[] = has("part.legend")
    ? [{ tag: "div", classes: ["recharts-legend-wrapper"], children: [{ part: "part.legend", tag: "div", classes: code.cn(code.legend, s.verticalAlign === "top" ? code.legendTop : code.legendBottom), children: legendItems }] }]
    : []
  return {
    part: "part.root", tag: "div", classes: code.root, attrs: { "data-slot": "chart", "data-chart": "chart-r0" },
    children: [{ tag: "div", classes: ["recharts-responsive-container"], children: [{ tag: "div", classes: ["recharts-wrapper"], children: [{ tag: "svg", classes: ["recharts-surface"] }, ...tooltip, ...legend] }] }],
  }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const chartShapeOf = (a: CanonicalAssignment): ChartShape => ({
  indicator: a.props.get("prop.indicator")!,
  verticalAlign: a.props.get("prop.vertical-align")!,
  label: flag(a, "part:part.tooltip-label"),
  tooltipIndicator: flag(a, "part:part.tooltip-indicator"),
})

/**
 * Present parts only; the indicator's height is set only for the dot (the line and dashed indicators
 * stretch with the row). A configured icon's color comes from its row's svg-child rule
 * ([&>svg]:text-muted-foreground), of which the evaluator reads only the size: the color is not compared
 * in code (deferred; option B of the decision record in docs/discovery/0026).
 */
const applies = (a: CanonicalAssignment, part: string, property?: string, figma = false) =>
  a.variables.get(`part:${part}`) !== false &&
  (part !== "part.tooltip-indicator" || property !== "height" || a.props.get("prop.indicator") === "dot") &&
  (figma || !((part === "part.tooltip-icon" || part === "part.legend-icon") && property === "foreground-color"))

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
export const CHART_BASE: ChartShape = { indicator: "dot", verticalAlign: "bottom", label: true, tooltipIndicator: true }
const BASE = CHART_BASE

/**
 * Representative:
 * - five series (four plain and one with an icon) equal two: each row's and item's values are unchanged;
 * - one series without an icon: the label nests beside a line or dashed indicator, and the label's,
 *   indicator's, name's and value's values are unchanged;
 * - hideLabel, hideIndicator and hideIcon each change no other part's compared value.
 */
export function chartScenarios(code: ChartCode) {
  const values: Record<string, unknown>[] = []
  const compare = (a: Map<string, { value?: unknown } | undefined>, b: Map<string, { value?: unknown } | undefined>, skip: string[] = []) =>
    CHART_PROPERTIES.filter(([p]) => !skip.includes(p)).filter(([p, q]) => json(a, `${p}|${q}`) !== json(b, `${p}|${q}`)).map(([p, q]) => `${p} ${q}`)
  const push = (scenario: string, dark: boolean, differing: string[]) => values.push({ scenario, dark, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
  for (const dark of [false, true]) {
    const state = { dark, dir: "ltr" } as CodeState
    const m = (s: Partial<ChartShape>) => code.elements(chartTree(code, { ...BASE, ...s }), state)
    for (const indicator of ["dot", "line", "dashed"]) {
      push(`five series equal two (${indicator} indicator)`, dark, compare(m({ indicator }), m({ indicator, series: 4 })))
      push(`one series, with the label nested beside a line or dashed indicator, equals two (${indicator} indicator)`, dark, compare(m({ indicator }), m({ indicator, iconSeries: 0 }), ["part.tooltip-icon", "part.legend-icon"]))
      push(`hideLabel changes no other part (${indicator} indicator)`, dark, compare(m({ indicator }), m({ indicator, label: false }), ["part.tooltip-label"]))
      push(`hideIndicator changes no other part (${indicator} indicator)`, dark, compare(m({ indicator }), m({ indicator, tooltipIndicator: false }), ["part.tooltip-indicator"]))
    }
    push("hideIcon (a color square in place of the legend icon) changes no other part", dark, compare(m({}), m({ hideIcon: true }), ["part.legend-icon"]))
  }
  return { coverage: "representative", values }
}

export function chartCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ChartCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: CHART_PROPERTIES, labels: { noParts: "chart", noStates: "rest" }, classes: () => [], tree: (a) => chartTree(code, chartShapeOf(a)), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream chart.tsx) of one chart as a composed tree: the container (data-chart) around Recharts' wrapper and surface, the tooltip content inside Recharts' tooltip wrapper (the label and one row with its indicator or configured icon, name and value) and the legend content inside Recharts' legend wrapper (one item with its color square or configured icon), over the three indicators, the three legend sides and the label's, indicator's and icons' presence, in both color modes and directions, at the canonical configuration. Several series are a representative scenario. Declared CSS values only: Recharts' SVG, chart geometry, tooltip positioning and the series colors (inline custom properties from the payload) are not evaluated. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "The tooltip and legend content are rendered by Recharts with an active payload of two series (the content renders nothing otherwise): the first without an icon (its indicator or color square), the second with a configured icon, as chart.tsx renders a configuration with one icon. The parts carry no attribute, so they are assumed present rather than enumerated; representative scenarios cover five series, one series (the nested label) and hideLabel, hideIndicator and hideIcon.",
      "Series colors are consumer values: the indicator's --color-bg and --color-border and the square's background are inline styles from the payload, not compared.",
    ],
    deferred: [
      { context: "Recharts SVG", note: "The container restyles Recharts' generated SVG through 13 descendant rules ([&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground, the grid's and reference lines' [stroke='#ccc'] strokes, the cursor, white dot and sector strokes, outlines): they are listed among the unsupported selectors (descendant rules on Recharts' classes and attribute values setting fill, stroke and outline, outside the property vocabulary); verified in the browser (Step 7)." },
      { context: "series colors", note: "ChartStyle writes --color-<key> per color mode for the configuration's series, and the consumer's Recharts props read var(--color-<key>); the stylesheet's text is checked in the server markup, and the rendered series colors in the browser (Step 7). Series colors are consumer values, never token values." },
      { context: "geometry", note: "The responsive size (aspect-video, ResponsiveContainer's measurement from initialDimension), axes, ticks, bars, lines and sectors, tooltip positioning and the cursor are Recharts' runtime geometry (Step 7)." },
      { context: "tooltip shadow and type", note: "The tooltip's shadow (shadow-xl) and the value's monospaced tabular figures (font-mono, tabular-nums) are outside the property vocabulary; declared, not compared." },
      { context: "dashed indicator", note: "The dashed indicator is a 1.5 px dashed border with no width (w-0 border-[1.5px] border-dashed bg-transparent), and nested beside a single row's label it gains a 2 px vertical margin (my-0.5): its border is the series color (inline) and margins are outside the property vocabulary." },
      { context: "icon color", note: "A configured icon takes its color from its row's or item's svg-child rule ([&>svg]:text-muted-foreground); the evaluator reads only the size from svg-child rules, so the icons' color is bound from upstream's classes but not compared in code. No evaluator change is made (option B of the decision record in docs/discovery/0026); verified in the browser (Step 7)." },
      { context: "interaction", note: "Recharts' accessibility layer (keyboard focus and arrow keys moving the tooltip), hover, animation and reduced motion are runtime (Step 7)." },
      { context: "configuration", note: "The configuration is trusted developer input: ChartStyle writes its keys and colors into a style element unescaped; consumers must never build it from user input." },
    ],
    notes: [
      "The tooltip label's and the legend items' text color is inherited (no class of their own); Figma draws the label in the popover foreground and the legend names in the foreground.",
      "The container's aspect ratio (aspect-video) and the tooltip's minimum width (min-w-32) are outside the property vocabulary.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: CHART_ASSUMED_PRESENT },
    representative: chartScenarios(code),
  }, options)
}

// Figma: the tooltip and legend sets draw their parts; ChartContainer (withheld until its deviation is
// reviewed) draws the container around example Recharts compositions.
const SET_PARTS: Record<string, readonly string[]> = {
  ChartContainer: ["part.root"],
  ChartTooltipContent: ["part.tooltip", "part.tooltip-label"],
  ChartTooltipItem: ["part.tooltip-item", "part.tooltip-indicator", "part.tooltip-name", "part.tooltip-value"],
  ChartLegendContent: ["part.legend"],
  ChartLegendItem: ["part.legend-item", "part.legend-indicator"],
}
const FIXED_SIZE = new Set(["part.tooltip-indicator", "part.legend-indicator"])

export const chartFigmaAdapter: FigmaParityAdapter = {
  properties: CHART_PROPERTIES,
  unsupported: {},
  labels: { noParts: "chart", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true, width: () => FIXED_SIZE.has(part), height: () => FIXED_SIZE.has(part) }),
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property, true) ? "compare" : "skip"),
}

export const chartFigmaReport = (input: ComponentInputs) => figmaParityReport(input, chartFigmaAdapter)
