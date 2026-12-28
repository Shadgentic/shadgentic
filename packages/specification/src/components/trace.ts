// Trace parity adapters: the pinned upstream trace.tsx (one static class list per export) and the
// read-only Figma Trace sets. TraceCollapsible renders the Collapsible component (collapsible.tsx,
// behavior-only: Base UI Collapsible, no classes of its own) with Trace's classes; Base UI marks
// the open root data-open, the trigger aria-expanded and data-panel-open, and mounts the panel only
// while open. A collapsible step's line sits in its trigger; a plain line sits in the root.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const TRACE_SOURCE = "apps/website/src/components/ui/trace.tsx"
export const COLLAPSIBLE_SOURCE = "apps/website/src/components/ui/collapsible.tsx"
/** Upstream sources the Trace evidence reads besides trace.tsx (its cache key): the collapsible renders Collapsible. */
export const TRACE_SOURCES = [COLLAPSIBLE_SOURCE]

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
export const TRACE_PROPERTIES: [string, string][] = [
  ...pairs("part.root", "gap"),
  ...pairs("part.line", "gap", "font-size", "line-height", "foreground-color", "opacity"),
  ...pairs("part.icon", "icon-size"),
  ...pairs("part.trigger", "gap", "radius", "foreground-color", "ring-width", "ring-color"),
  ...pairs("part.chevron", "icon-size"),
  ...pairs("part.content", "foreground-color", "border-color", "padding-inline-start", "padding-inline-end"),
]

/** Parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const TRACE_FIXED_PARTS = ["part.icon", "part.title", "part.description"].map((id) => ({
  id,
  reason: "Consumer-composed line content: no compared declaration of trace.tsx reads these parts' presence (the icon's margin beside a title is layout), so the part's absence changes no compared value of another part (exhaustive independence test).",
}))

const EXPORTS = ["Trace", "TraceLine", "TraceIcon", "TraceTitle", "TraceDescription", "TraceCollapsible", "TraceCollapsibleTrigger", "TraceCollapsibleContent"] as const
export type TraceCode = ComponentCode & { classes: Record<(typeof EXPORTS)[number] | "TraceCollapsibleContentInner", string[]>; chevron: string[] }

const literals = (text: string, pattern: RegExp, what: string) => {
  const m = pattern.exec(text)
  if (!m) throw new Error(`${TRACE_SOURCE}: ${what} cannot be read statically.`)
  return m[1]!.split(/\s+/).filter(Boolean)
}

export async function loadTraceCode(repo: string): Promise<TraceCode> {
  const text = readFileSync(join(repo, TRACE_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, TRACE_SOURCE, slot)
  const classes = {
    Trace: s("trace"),
    TraceLine: s("trace-line"),
    TraceIcon: s("trace-icon"),
    TraceTitle: s("trace-title"),
    TraceDescription: s("trace-description"),
    TraceCollapsible: s("trace-collapsible"),
    TraceCollapsibleTrigger: s("trace-collapsible-trigger"),
    // The panel's class list is a plain string (no cn); the inner column's is cn(…, className).
    TraceCollapsibleContent: literals(text, /data-slot="trace-collapsible-content"\s+className="([^"]+)"/, "the panel"),
    TraceCollapsibleContentInner: s("trace-collapsible-content-inner"),
  }
  // The trigger's chevron: <TraceIcon className="…">, merged into TraceIcon's classes by cn.
  const chevronExtra = literals(text, /<TraceIcon className="([^"]+)">/, "the chevron")
  const { cn } = codeTools(repo)
  const chevron = cn(classes.TraceIcon.join(" "), chevronExtra.join(" ")).split(/\s+/).filter(Boolean)
  const code = await componentCode(repo, [...Object.values(classes), chevron], undefined, { composition: true })
  return { ...code, classes, chevron }
}

export interface TraceShape {
  status: string
  open: boolean
  focus: boolean
  collapsible: boolean
  trigger: boolean
  chevron: boolean
  content: boolean
  /** Fixed parts, present in the enumeration; the independence test removes each. */
  icon?: boolean
  title?: boolean
  description?: boolean
}

/**
 * root > line (a plain step) or root > collapsible > (trigger > (line, chevron), panel > content):
 * the line > (icon > svg, title, description).
 */
export function traceTree(code: TraceCode, s: TraceShape): ElementSpec {
  const has = (x: boolean | undefined) => x !== false
  const c = code.classes
  const line: ElementSpec = {
    part: "part.line", tag: "span", classes: c.TraceLine, attrs: { "data-slot": "trace-line", ...(s.status === "default" ? {} : { "data-status": s.status }) },
    children: [
      ...(has(s.icon) ? [{ tag: "span", classes: c.TraceIcon, attrs: { "data-slot": "trace-icon", "aria-hidden": "true" }, children: [{ part: "part.icon", tag: "svg", classes: [] }] }] : []),
      ...(has(s.title) ? [{ part: "part.title", tag: "span", classes: c.TraceTitle, attrs: { "data-slot": "trace-title" } }] : []),
      ...(has(s.description) ? [{ part: "part.description", tag: "span", classes: c.TraceDescription, attrs: { "data-slot": "trace-description" } }] : []),
    ],
  }
  if (!s.collapsible) return { part: "part.root", tag: "div", classes: c.Trace, attrs: { "data-slot": "trace" }, children: [line] }
  const open: Record<string, string> = s.open ? { "data-open": "" } : {}
  const trigger: ElementSpec = {
    part: "part.trigger", tag: "button", classes: c.TraceCollapsibleTrigger,
    attrs: { type: "button", "data-slot": "trace-collapsible-trigger", "aria-expanded": s.open ? "true" : "false", ...(s.open ? { "data-panel-open": "" } : {}) },
    ...(s.focus ? { focused: true } : {}),
    children: [line, ...(s.chevron ? [{ tag: "span", classes: code.chevron, attrs: { "data-slot": "trace-icon", "aria-hidden": "true" }, children: [{ part: "part.chevron", tag: "svg", classes: [] }] }] : [])],
  }
  const panel: ElementSpec = { tag: "div", classes: c.TraceCollapsibleContent, attrs: { "data-slot": "trace-collapsible-content", ...open }, children: [{ part: "part.content", tag: "div", classes: c.TraceCollapsibleContentInner, attrs: { "data-slot": "trace-collapsible-content-inner" } }] }
  const collapsible: ElementSpec = { part: "part.collapsible", tag: "div", classes: c.TraceCollapsible, attrs: { "data-slot": "trace-collapsible", ...open }, children: [...(s.trigger ? [trigger] : [line]), ...(s.content && s.open ? [panel] : [])] }
  return { part: "part.root", tag: "div", classes: c.Trace, attrs: { "data-slot": "trace" }, children: [collapsible] }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const traceShapeOf = (a: CanonicalAssignment): TraceShape => ({
  status: a.props.get("prop.status")!,
  open: flag(a, "state:state.open"),
  focus: flag(a, "state:state.focus-visible"),
  collapsible: flag(a, "part:part.collapsible"),
  trigger: flag(a, "part:part.trigger"),
  // Assumed present: the chevron is the trigger's own icon (not mapped by the binding).
  chevron: a.variables.get("part:part.chevron") !== false,
  content: flag(a, "part:part.content"),
})

/**
 * The trigger, chevron and content exist only in a collapsible step, the chevron only in its
 * trigger, and the content only while open; the trigger's ring only while focused.
 */
const applies = (a: CanonicalAssignment, part: string, property?: string) => {
  const collapsible = flag(a, "part:part.collapsible")
  if (part === "part.trigger") return collapsible && flag(a, "part:part.trigger") && (!property?.startsWith("ring") || flag(a, "state:state.focus-visible"))
  if (part === "part.chevron") return collapsible && flag(a, "part:part.trigger")
  if (part === "part.content") return collapsible && flag(a, "part:part.content") && flag(a, "state:state.open")
  return a.variables.get(`part:${part}`) !== false
}

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.parse(JSON.stringify(m.get(k)?.value ?? null))

/** Representative: a line wrapped in a link (the root's child rules: a rounded wrapper with a focus ring), at rest and focused. The line's in-[a:hover] foreground is not evaluated (a hovered ancestor; DSC-143). */
export function traceScenarios(code: TraceCode) {
  const values: Record<string, unknown>[] = []
  for (const focus of [false, true]) {
    const state = { dark: false, dir: "ltr" } as CodeState
    const line: ElementSpec = { part: "part.line", tag: "span", classes: code.classes.TraceLine, attrs: { "data-slot": "trace-line" } }
    const m = code.elements({ tag: "div", classes: code.classes.Trace, attrs: { "data-slot": "trace" }, children: [{ part: "part.link", tag: "a", classes: [], attrs: { href: "#" }, ...(focus ? { focused: true } : {}), children: [line] }] }, state)
    values.push({ scenario: `line in a link${focus ? ", focused" : ""}`, link: { radius: json(m, "part.link|radius"), ringWidth: json(m, "part.link|ring-width"), ringColor: json(m, "part.link|ring-color") } })
  }
  return { coverage: "representative", values }
}

export function traceCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: TraceCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: TRACE_PROPERTIES, labels: { noParts: "line", noStates: "closed" }, classes: () => [], tree: (a) => traceTree(code, traceShapeOf(a)), applies, expectedFlags: ["dark", "focusVisible", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream trace.tsx with collapsible.tsx) of a trace as a composed tree: a plain line, or a collapsible step (Collapsible) whose trigger wraps the line and a chevron and whose panel holds the content, over every status, open or closed, hovered or not and focused or not, in both color modes and directions, at the canonical configuration. A line wrapped in a link is a representative scenario. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "Base UI 1.9.0 Collapsible attributes as rendered on the server: data-open on the root and panel while open, aria-expanded and data-panel-open on the trigger; the panel is mounted only while open.",
      "Hover is document-wide in the evaluator; focus is the trigger's.",
    ],
    deferred: [
      { context: "execution", note: "Running, failing and pending steps are the application's information; the component presents the status it is given. Expansion, keyboard activation and announcements are Collapsible runtime (Step 7)." },
      { context: "motion", note: "The running title's shimmer (stopped under reduced motion), the chevron's rotation and the panel's height transition are outside the property vocabulary (Step 7)." },
    ],
    notes: [
      "The description's color is 70 % of the muted foreground (text-muted-foreground/70); no token binds it, so it is not compared.",
      "A line inside a hovered link or button turns foreground (in-[a:hover,button:hover]:text-foreground; destructive when failed): not evaluated, the evaluator does not read a hovered ancestor (:where(:is(a:hover, button:hover))), so the rules are listed among the unsupported selectors (DSC-143).",
      "The content's rule and indent are physical (border-l, ml, pl-4, pr-1; DSC-142): the contract binds them as the inline start and end, which hold in left-to-right documents only.",
      "The chevron points right in both directions and turns 90 degrees while open (DSC-142).",
      "Layout is not compared: truncation, widths, the icon's margin beside a title, the panel's height and overflow.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.chevron"] },
    representative: traceScenarios(code),
    fixedParts: TRACE_FIXED_PARTS,
  }, options)
}

// Figma: TraceLine draws the line (icon, title, description); TraceCollapsibleTrigger the trigger
// and chevron; TraceCollapsibleContent the content's inner column; Trace the root.
const SET_PARTS: Record<string, readonly string[]> = {
  Trace: ["part.root"],
  TraceLine: ["part.line", "part.icon", "part.description"],
  TraceIcon: ["part.icon"],
  TraceCollapsibleTrigger: ["part.trigger", "part.chevron"],
  TraceCollapsibleContent: ["part.content"],
}

export const traceFigmaAdapter: FigmaParityAdapter = {
  properties: TRACE_PROPERTIES,
  unsupported: {
    "foreground-color": "Not observed for the content: its slot holds an example instance (a CodeBlock) whose text is not the content's.",
  },
  labels: { noParts: "line", noStates: "closed" },
  // The line's color is its title's, found by anatomy: RTL variants put the description's text first.
  observe: (o, part, property) => (part === "part.content" && property === "foreground-color" ? undefined : figmaValue(o, part === "part.line" && property === "foreground-color" ? "part.title" : part, property, { framePadding: true })),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

export const traceFigmaReport = (input: ComponentInputs) => figmaParityReport(input, traceFigmaAdapter)
