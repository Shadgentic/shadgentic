// Button Group parity adapters: the pinned upstream button-group.tsx (ButtonGroup with
// buttonGroupVariants, ButtonGroupText, ButtonGroupSeparator on the Separator component) and the
// read-only Figma ButtonGroup sets. Items are consumer components with their own contracts (the
// Button items here are buttonVariants from the pinned button.tsx); the group joins its data-slot
// children by position. The enumeration evaluates the group's own parts (text, separator) in a
// representative group; joined corners and borders, Button's group radius and nested groups are
// representative scenarios in both directions. Button's own report keeps its standalone context.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { SEPARATOR_SOURCE } from "./field.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, staticClasses, type ComponentInputs } from "./shared.ts"

export const BUTTON_GROUP_SOURCE = "apps/website/src/components/ui/button-group.tsx"
/** Upstream sources the Button Group evidence reads besides button-group.tsx (its cache key). */
export const BUTTON_GROUP_SOURCES = [BUTTON_SOURCE, SEPARATOR_SOURCE]

const PROPERTIES: [string, string][] = [
  ...["background-color", "border-color", "border-width", "radius", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight"].map((p) => ["part.text", p] as [string, string]),
  ["part.separator", "background-color"],
]

export type ButtonGroupCode = ComponentCode & { group: (orientation: string) => string[]; text: string[]; separator: string[]; button: (size: string, variant?: string) => string[] }

export async function loadButtonGroupCode(repo: string): Promise<ButtonGroupCode> {
  const text = readFileSync(join(repo, BUTTON_GROUP_SOURCE), "utf8")
  const group = cvaOf(repo, BUTTON_GROUP_SOURCE, "buttonGroupVariants")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  const groupText = /function ButtonGroupText[\s\S]*?cn\(\s*"([^"]+)"/.exec(text)?.[1]?.split(/\s+/)
  if (!groupText) throw new Error(`${BUTTON_GROUP_SOURCE}: no ButtonGroupText class list.`)
  // ButtonGroupSeparator renders <Separator className={cn("…", className)}>; Separator merges cn(its classes, className).
  const separator = group.cn(staticClasses(readFileSync(join(repo, SEPARATOR_SOURCE), "utf8"), SEPARATOR_SOURCE).join(" "), slotLiterals(text, BUTTON_GROUP_SOURCE, "button-group-separator").join(" "))
  const sizes = Object.keys(button.variants.size!)
  const lists = [...["horizontal", "vertical"].map((o) => group.build({ orientation: o })), groupText, separator, ...sizes.map((s) => button.build({ variant: "outline", size: s }))]
  const code = await componentCode(repo, lists, undefined, { composition: true })
  return { ...code, group: (o) => group.build({ orientation: o }), text: groupText, separator, button: (size, variant = "outline") => button.build({ variant, size }) }
}

const buttonEl = (code: ButtonGroupCode, size = "default", part?: string): ElementSpec => ({ ...(part ? { part } : {}), tag: "button", classes: code.button(size), attrs: { "data-slot": "button" } })
const groupEl = (code: ButtonGroupCode, orientation: string, children: ElementSpec[], part?: string): ElementSpec => ({ ...(part ? { part } : {}), tag: "div", classes: code.group(orientation), attrs: { role: "group", "data-slot": "button-group", "data-orientation": orientation }, children })

/** A representative group: a button, a text box, a separator and a button. */
export function buttonGroupTree(code: ButtonGroupCode, a: CanonicalAssignment): ElementSpec {
  return groupEl(code, a.props.get("prop.orientation")!, [
    buttonEl(code),
    { part: "part.text", tag: "div", classes: code.text, attrs: { "data-slot": "button-group-text" } },
    { part: "part.separator", tag: "div", classes: code.separator, attrs: { "data-slot": "button-group-separator", "data-orientation": "vertical" } },
    buttonEl(code),
  ], "part.root")
}

const px = (v: { value?: { kind: string; px?: number; n?: number } } | undefined) => (v?.value?.kind === "length" ? v.value.px : v?.value?.kind === "number" && v.value.n === 0 ? 0 : v?.value ? JSON.stringify(v.value) : null)
const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"]
const SIDES = ["top", "right", "bottom", "left"]

/**
 * Representative scenarios: one-, two- and three-button groups (each position) in both
 * orientations and directions, the Button group radius per size against the standalone Button,
 * and a group of groups.
 */
export function buttonGroupScenarios(code: ButtonGroupCode) {
  const joined: Record<string, unknown>[] = []
  for (const orientation of ["horizontal", "vertical"])
    for (const dir of ["ltr", "rtl"] as const)
      for (const count of [1, 2, 3])
        for (let i = 0; i < count; i++) {
          const tree = groupEl(code, orientation, Array.from({ length: count }, (_, j) => buttonEl(code, "default", j === i ? "part.item" : undefined)))
          const m = code.elements(tree, { dark: false, dir } as CodeState)
          joined.push({ scenario: "joined items", orientation, dir, count, position: count === 1 ? "single" : i === 0 ? "first" : i === count - 1 ? "last" : "middle", status: "recorded", cornerRadii: CORNERS.map((c) => px(m.get(`part.item|radius-${c}`))), borderWidths: SIDES.map((s) => px(m.get(`part.item|border-${s}-width`))) })
        }
  const radius = ["default", "xs", "sm", "lg", "icon", "icon-xs", "icon-sm"].map((size) => {
    const ltr = { dark: false, dir: "ltr" } as CodeState
    const inGroup = code.elements(groupEl(code, "horizontal", [buttonEl(code, size, "part.item")]), ltr)
    const alone = code.elements({ tag: "div", classes: [], children: [buttonEl(code, size, "part.item")] }, ltr)
    return { scenario: "button radius in a group", size, status: "recorded", inGroup: px(inGroup.get("part.item|radius")), standalone: px(alone.get("part.item|radius")) }
  })
  const nested = ["horizontal", "vertical"].map((orientation) => {
    const m = code.elements(groupEl(code, orientation, [groupEl(code, "horizontal", [buttonEl(code), buttonEl(code)]), groupEl(code, "horizontal", [buttonEl(code)])], "part.root"), { dark: false, dir: "ltr" } as CodeState)
    return { scenario: "group of groups", orientation, status: "recorded", gap: px(m.get("part.root|gap")) }
  })
  return { coverage: "representative", values: [...joined, ...radius, ...nested] }
}

export function buttonGroupCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ButtonGroupCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "group", noStates: "rest" }, classes: () => [], tree: (a) => buttonGroupTree(code, a), expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream button-group.tsx with button.tsx and separator.tsx) of the group's own parts (text, separator) in a representative group (button, text, separator, button) for every orientation, as a composed tree. Items keep their own contracts; joined corners and borders, Button's group radius and nested groups are representative scenarios. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Items are outline Buttons (data-slot=button); any data-slot child joins the same way.", "Base UI 1.9.0 (installed; upstream declares 1.6.0, OI-011): ButtonGroupText renders data-slot=button-group-text."],
    deferred: [{ context: "focus and keyboard", note: "Focus order and the focused item's stacking (focus-visible:z-10) are runtime behavior (Step 7)." }, { context: "Select items", note: "select-trigger rules apply to Select (not onboarded)." }],
    notes: ["The canonical text radius is its border-radius; per-corner radii follow position (scenarios). Corners and borders are physical (rounded-r, border-l): see the right-to-left scenarios (OI-002).", "Button's group radius (in-data-[slot=button-group]:rounded-lg) is a context of Button evaluated here; Button's own report stays standalone."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: buttonGroupScenarios(code),
  }, options)
}

export const buttonGroupFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "group", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true }),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

/** The parts each bound Figma set draws (the ButtonGroup set is captured, not bound). */
const SET_PARTS: Record<string, readonly string[]> = { ButtonGroupText: ["part.text"], ButtonGroupSeparator: ["part.separator"] }

export const buttonGroupFigmaReport = (input: ComponentInputs) => figmaParityReport(input, buttonGroupFigmaAdapter)
