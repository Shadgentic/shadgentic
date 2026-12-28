// Resizable parity adapters: the pinned upstream resizable.tsx (react-resizable-panels 4.5.8: Group,
// Panel, Separator) and the read-only Figma Resizable sets. The composed tree is a group of two
// panels with a handle between them, as the library renders it: the group carries no
// aria-orientation (its layout is the library's inline flex direction), and the handle's
// aria-orientation is perpendicular to the group's. Panel sizes, constraints, collapsing, dragging
// and keyboard resizing are the library's runtime (Step 7); no geometry is computed here.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const RESIZABLE_SOURCE = "apps/website/src/components/ui/resizable.tsx"
/** Installed packages whose rendering the tree describes (the evidence key records their versions). */
export const RESIZABLE_PACKAGES = ["react-resizable-panels"]

const PROPERTIES: [string, string][] = [
  ["part.handle", "background-color"], ["part.handle", "width"], ["part.handle", "height"], ["part.handle", "ring-width"], ["part.handle", "ring-color"],
  ["part.grip", "background-color"], ["part.grip", "width"], ["part.grip", "height"], ["part.grip", "radius"],
]

export type ResizableCode = ComponentCode & { group: string[]; handle: string[]; grip: string[] }

export async function loadResizableCode(repo: string): Promise<ResizableCode> {
  const text = readFileSync(join(repo, RESIZABLE_SOURCE), "utf8")
  const group = slotLiterals(text, RESIZABLE_SOURCE, "resizable-panel-group")
  const handle = slotLiterals(text, RESIZABLE_SOURCE, "resizable-handle")
  const grip = /\{withHandle && \(\s*<div className="([^"]+)"/.exec(text)?.[1]?.split(/\s+/)
  if (!grip) throw new Error(`${RESIZABLE_SOURCE}: no grip class list.`)
  const code = await componentCode(repo, [group, handle, grip], undefined, { composition: true })
  return { ...code, group, handle, grip }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

export interface ResizableShape {
  orientation: string
  panels: number
  grip: boolean
  /** data-separator of the evaluated (first) handle. */
  separator?: "inactive" | "hover" | "active"
  focused?: boolean
}

/** A group of panels with a handle between each pair; the first handle is evaluated. */
export function resizableTree(code: ResizableCode, s: ResizableShape): ElementSpec {
  const panel = (i: number): ElementSpec => ({ ...(i === 0 ? { part: "part.panel" } : {}), tag: "div", classes: [], attrs: { "data-slot": "resizable-panel", "data-panel": "true" }, children: [{ tag: "div", classes: [] }] })
  const handle = (i: number): ElementSpec => ({
    ...(i === 0 ? { part: "part.handle" } : {}),
    tag: "div",
    classes: code.handle,
    attrs: { "data-slot": "resizable-handle", role: "separator", tabindex: "0", "aria-orientation": s.orientation === "horizontal" ? "vertical" : "horizontal", "data-separator": (i === 0 && s.separator) || "inactive" },
    ...(i === 0 && s.focused ? { focused: true } : {}),
    children: s.grip ? [{ ...(i === 0 ? { part: "part.grip" } : {}), tag: "div", classes: code.grip }] : [],
  })
  const children = Array.from({ length: s.panels }, (_, i) => (i === 0 ? [panel(0)] : [handle(i - 1), panel(i)])).flat()
  return { part: "part.root", tag: "div", classes: code.group, attrs: { "data-slot": "resizable-panel-group", "data-group": "true" }, children }
}

export function resizableAssignmentTree(code: ResizableCode, a: CanonicalAssignment): ElementSpec {
  const separator = flag(a, "state:state.active") ? "active" : flag(a, "state:state.hover") ? "hover" : "inactive"
  return resizableTree(code, { orientation: a.props.get("prop.orientation")!, panels: 2, grip: true, separator, focused: flag(a, "state:state.focus-visible") })
}

/** The handle's thickness is owned by orientation: the width of a vertical line, the height of a horizontal one. */
const applies = (a: CanonicalAssignment, part: string, property?: string) => {
  if (part !== "part.handle" || (property !== "width" && property !== "height")) return true
  return (property === "width") === (a.props.get("prop.orientation") === "horizontal")
}

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/**
 * Representative scenarios: the handle without a grip, two and three panels (every handle carries
 * the same classes), both orientations in both directions, and the group's own layout class.
 */
export function resizableScenarios(code: ResizableCode) {
  const values: Record<string, unknown>[] = []
  for (const orientation of ["horizontal", "vertical"])
    for (const dir of ["ltr", "rtl"] as const)
      for (const [panels, grip] of [[2, false], [2, true], [3, true]] as const) {
        const m = code.elements(resizableTree(code, { orientation, panels, grip }), { dark: false, dir } as CodeState)
        values.push({ scenario: "handle by orientation", orientation, dir, panels, grip, status: "recorded", width: json(m, "part.handle|width"), height: json(m, "part.handle|height"), background: json(m, "part.handle|background-color"), gripWidth: json(m, "part.grip|width"), gripHeight: json(m, "part.grip|height") })
      }
  // The group's aria-[orientation=vertical]:flex-col targets an attribute react-resizable-panels 4.5.8 does not render.
  const group = resizableTree(code, { orientation: "vertical", panels: 2, grip: false })
  values.push({ scenario: "group orientation class", status: "inert", classes: code.group.filter((c) => c.includes("orientation")), groupAttributes: Object.keys(group.attrs ?? {}).sort(), note: "the library's inline flex-direction lays the panels out" })
  return { coverage: "representative", values }
}

export function resizableCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ResizableCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "panels", noStates: "rest" }, classes: () => [], tree: (a) => resizableAssignmentTree(code, a), applies, expectedFlags: ["dark", "focusVisible"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream resizable.tsx) of a group of two panels and a handle with its grip as react-resizable-panels 4.5.8 renders them, over both orientations, both color modes and directions, and every combination of focus, hover and dragging except the verified exclusion. Panel sizes, constraints, collapsing, pointer and keyboard resizing and layout persistence are the library's runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "react-resizable-panels 4.5.8 (installed exactly as the pinned upstream lockfile resolves it).", "The grip is present in the enumeration (withHandle); scenarios cover handles without it and three panels."],
    deferred: [
      { context: "resizing", note: "Panel sizes, minimum, maximum and collapsed sizes, collapsing, pointer dragging, keyboard resizing, cursor styles and layout persistence are react-resizable-panels runtime behavior (Step 7)." },
      { context: "hit area", note: "The handle's after: element and the library's minimum target size widen the hit area; geometry is not evaluated." },
    ],
    notes: ["The grip's rotate-90 for vertical groups and the after: hit area are transforms and pseudo-elements, not compared.", "hover and active (data-separator) carry no upstream styling."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.grip"] },
    representative: resizableScenarios(code),
  }, options)
}

const ROTATED = "In a vertical group the code rotates the grip (rotate-90 on w-1 h-6); Figma draws it already rotated, so its layer width and height are not the declared ones."

export const resizableFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: { width: ROTATED, height: ROTATED },
  labels: { noParts: "panels", noStates: "rest" },
  // The vertical group's grip dimensions are a transform in code (ROTATED): reported as unsupported.
  // The handle's 1 px line and the grip's width are declared values, not sample sizes.
  observe: (o, part, property) => (part === "part.grip" && (property === "width" || property === "height") && o.assignment.props.get("prop.orientation") === "vertical" ? undefined : figmaValue(o, part, property, { width: () => true })),
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) && (part !== "part.grip" || o.assignment.variables.get("part:part.grip") === true) ? "compare" : "skip"),
}

/** The parts each bound Figma set draws. */
const SET_PARTS: Record<string, readonly string[]> = { ResizableHandle: ["part.handle", "part.grip"] }

export const resizableFigmaReport = (input: ComponentInputs) => figmaParityReport(input, resizableFigmaAdapter)
