// Input Group parity adapters: the pinned upstream input-group.tsx (InputGroup, InputGroupAddon with
// inputGroupAddonVariants, InputGroupButton on Button, InputGroupText, InputGroupInput on Input and
// InputGroupTextarea on Textarea) and the read-only Figma InputGroup sets. The group's focus,
// invalid and disabled presentation follows its control through :has(): the composed tree carries
// the control's state (focused, aria-invalid, disabled), and the control's own rules read it as
// element states (composition cascade). The control's merged classes are cn(Input, group resets).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { INPUT_SOURCE } from "./input.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, staticClasses, type ComponentInputs } from "./shared.ts"

export const INPUT_GROUP_SOURCE = "apps/website/src/components/ui/input-group.tsx"
const TEXTAREA_SOURCE = "apps/website/src/components/ui/textarea.tsx"
export const BUTTON_SOURCE = "apps/website/src/components/ui/button.tsx"
/** Upstream sources the Input Group evidence reads besides input-group.tsx (its cache key). */
export const INPUT_GROUP_SOURCES = [INPUT_SOURCE, TEXTAREA_SOURCE, BUTTON_SOURCE]

const ROOT = ["height", "radius", "border-width", "border-color", "background-color", "ring-width", "ring-color", "opacity"]
const PROPERTIES: [string, string][] = [
  ...ROOT.map((p) => ["part.root", p] as [string, string]),
  ...["foreground-color", "font-size", "font-weight", "gap", "padding-inline-start", "padding-inline-end"].map((p) => ["part.addon", p] as [string, string]),
  ...["border-width", "background-color", "ring-width", "padding-inline-start", "padding-inline-end"].map((p) => ["part.input", p] as [string, string]),
  ...["border-width", "background-color", "ring-width"].map((p) => ["part.textarea", p] as [string, string]),
]

export type InputGroupCode = ComponentCode & {
  root: string[]
  addon: (align: string) => string[]
  text: string[]
  input: string[]
  textarea: string[]
  button: (size: string, variant?: string) => string[]
  buttonAlone: (size: string, variant?: string) => string[]
}

export async function loadInputGroupCode(repo: string): Promise<InputGroupCode> {
  const text = readFileSync(join(repo, INPUT_GROUP_SOURCE), "utf8")
  const addon = cvaOf(repo, INPUT_GROUP_SOURCE, "inputGroupAddonVariants")
  const groupButton = cvaOf(repo, INPUT_GROUP_SOURCE, "inputGroupButtonVariants")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  const { cn } = addon
  const root = slotLiterals(text, INPUT_GROUP_SOURCE, "input-group")
  const textClasses = /function InputGroupText[\s\S]*?cn\(\s*"([^"]+)"/.exec(text)?.[1]?.split(/\s+/)
  if (!textClasses) throw new Error(`${INPUT_GROUP_SOURCE}: no InputGroupText class list.`)
  // InputGroupInput renders <Input className={cn("…", className)}>; Input merges cn(its classes, className).
  const control = (source: string, nth: number) => cn(staticClasses(readFileSync(join(repo, source), "utf8"), source).join(" "), slotLiterals(text, INPUT_GROUP_SOURCE, "input-group-control", nth).join(" "))
  const input = control(INPUT_SOURCE, 0)
  const textarea = control(TEXTAREA_SOURCE, 1)
  // InputGroupButton renders <Button variant size=default className={inputGroupButtonVariants({ size })}>.
  const buttonClasses = (size: string, variant = "ghost") => cn(button.build({ variant, size: "default" }).join(" "), groupButton.build({ size }).join(" "))
  const aligns = Object.keys(addon.variants.align!)
  const sizes = Object.keys(groupButton.variants.size!)
  const lists = [root, ...aligns.map((a) => addon.build({ align: a })), textClasses, input, textarea, ...sizes.map((s) => buttonClasses(s))]
  const code = await componentCode(repo, lists, undefined, { composition: true })
  return { ...code, root, addon: (a) => addon.build({ align: a }), text: textClasses, input, textarea, button: buttonClasses, buttonAlone: (size, variant = "ghost") => button.build({ variant, size }) }
}

const flag = (a: CanonicalAssignment, state: string) => a.variables.get(`state:${state}`) === true

/** A group of one addon (text and a button) and one control, the addon before or after it as its alignment orders it. */
export function inputGroupTree(code: InputGroupCode, a: CanonicalAssignment, controls: ("input" | "textarea")[] = (["input", "textarea"] as const).filter((c) => a.variables.get(`part:part.${c}`) !== false)): ElementSpec {
  const align = a.props.get("prop.align")!
  const size = a.props.get("prop.button-size")!
  const addon: ElementSpec = { part: "part.addon", tag: "div", classes: code.addon(align), attrs: { role: "group", "data-slot": "input-group-addon", "data-align": align }, children: [
    { tag: "span", classes: code.text },
    { tag: "button", classes: code.button(size), attrs: { "data-slot": "button", "data-size": size, type: "button" } },
  ] }
  // The group's states are its controls': focused (the first), aria-invalid and disabled.
  const fields: ElementSpec[] = controls.map((control, i) => ({
    part: `part.${control}`, tag: control, classes: control === "input" ? code.input : code.textarea,
    attrs: { "data-slot": "input-group-control", ...(flag(a, "state.invalid") ? { "aria-invalid": "true" } : {}), ...(flag(a, "state.disabled") ? { disabled: "" } : {}) },
    ...(flag(a, "state.focus-visible") && i === 0 ? { focused: true } : {}),
  }))
  const before = align === "inline-start" || align === "block-start"
  return { part: "part.root", tag: "div", classes: code.root, attrs: { "data-slot": "input-group", role: "group" }, children: before ? [addon, ...fields] : [...fields, addon] }
}

const STATE = { dark: false, dir: "ltr" } as CodeState
const px = (v: { value?: { kind: string; px?: number; n?: number } } | undefined) => (v?.value?.kind === "length" ? v.value.px : v?.value?.kind === "number" ? v.value.n : v?.value ? JSON.stringify(v.value) : null)
const assignment = (align: string, size = "xs") => ({ props: new Map([["prop.align", align], ["prop.button-size", size]]), variables: new Map() }) as unknown as CanonicalAssignment

/** Representative scenarios: a textarea control with block addons, and the group button sizes against a standalone Button. */
export function inputGroupScenarios(code: InputGroupCode) {
  const textarea = ["block-start", "block-end", "inline-end"].map((align) => {
    const m = code.elements(inputGroupTree(code, assignment(align), ["textarea"]), STATE)
    return { scenario: "textarea control", align, status: "recorded", rootHeight: px(m.get("part.root|height")), controlBorderWidth: px(m.get("part.textarea|border-width")), controlPaddingBlock: px(m.get("part.textarea|padding-block")), addonPaddingBlockStart: px(m.get("part.addon|padding-block-start")), addonPaddingBlockEnd: px(m.get("part.addon|padding-block-end")) }
  })
  const buttons = ["xs", "sm", "icon-xs", "icon-sm"].map((size) => {
    const inGroup = code.elements({ tag: "div", classes: [], children: [{ part: "part.button", tag: "button", classes: code.button(size), attrs: { "data-slot": "button", "data-size": size } }] }, STATE)
    const alone = code.elements({ tag: "div", classes: [], children: [{ part: "part.button", tag: "button", classes: code.buttonAlone("default"), attrs: { "data-slot": "button" } }] }, STATE)
    return { scenario: "group button size", size, status: "recorded", height: px(inGroup.get("part.button|height")), width: px(inGroup.get("part.button|width")), radius: px(inGroup.get("part.button|radius")), buttonDefault: { height: px(alone.get("part.button|height")), radius: px(alone.get("part.button|radius")) } }
  })
  // Physical inline addon padding in a right-to-left document.
  const rtl = ["inline-start", "inline-end"].map((align) => {
    const m = code.elements(inputGroupTree(code, assignment(align), ["input"]), { ...STATE, dir: "rtl" } as CodeState)
    return { scenario: "inline addon in a right-to-left document", align, status: "recorded", addonPaddingInlineStart: px(m.get("part.addon|padding-inline-start")), addonPaddingInlineEnd: px(m.get("part.addon|padding-inline-end")), controlPaddingInlineStart: px(m.get("part.input|padding-inline-start")), controlPaddingInlineEnd: px(m.get("part.input|padding-inline-end")) }
  })
  return { coverage: "representative", values: [...textarea, ...buttons, ...rtl] }
}

/** Addon padding is aligned: start padding for inline-start and block addons, end padding for inline-end and block addons; control padding only beside an inline addon. */
const applies = (a: CanonicalAssignment, part: string, property: string) => {
  const align = a.props.get("prop.align")
  const textarea = a.variables.get("part:part.textarea") === true
  // With a block addon or a textarea the group grows to its content (h-auto); Figma's group has no addon alignment.
  if (part === "part.root" && property === "height") return !textarea && (align === undefined || align.startsWith("inline-"))
  // The group's states are its control's: without a control they cannot occur.
  const states = ["state.focus-visible", "state.invalid", "state.disabled"].some((x) => a.variables.get(`state:${x}`) === true)
  if (states && a.variables.get("part:part.input") === false && !textarea) return false
  // The group's height and the input's padding assume one control: the input, or the textarea.
  if (part === "part.input" || part === "part.textarea") {
    if (a.variables.get(`part:${part}`) === false || (part === "part.input" && textarea)) return false
  }
  if (part === "part.addon" && property === "padding-inline-start") return align !== "inline-end"
  if (part === "part.addon" && property === "padding-inline-end") return align !== "inline-start"
  if (part === "part.input" && property === "padding-inline-start") return align === "inline-start"
  if (part === "part.input" && property === "padding-inline-end") return align === "inline-end"
  return true
}

export function inputGroupCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: InputGroupCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "group", noStates: "rest" }, classes: () => [], tree: (a) => inputGroupTree(code, a), applies, extraFlags: [["state:state.focus-visible", true, "focusVisible"], ["state:state.invalid", true, "invalid"], ["state:state.disabled", true, "disabled"]], expectedFlags: ["dark", "disabled", "focusVisible", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream input-group.tsx with input.tsx, textarea.tsx and button.tsx) over a representative group (one addon with text and a button, and an input control) for every addon alignment, group button size and combination of the control's focus, invalid and disabled states, as a composed tree. Input, Textarea and Button requirements are their own contracts. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size; viewport at least 48rem (the Input's md:text-sm).", "Browser supports color-mix(): the @supports branches apply.", "The group's states are its control's: focused (focus-visible), aria-invalid=true, disabled."],
    deferred: [
      { context: "focus and interaction", note: "The addon click handler that focuses the input, focus movement to group buttons and text entry are runtime behavior (Step 7)." },
      { context: "combobox content", note: "in-data-[slot=combobox-content] rules apply inside a Combobox (not onboarded)." },
    ],
    notes: ["The group states are realized by the composed tree: the code binding grammar has no descendant relation (DSC-066).", "Addon cursor, order, alignment, the kbd radius and the negative button margins are layout; addon icon size is a [&>svg] child rule of the addon."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.button", "part.text"] },
    representative: inputGroupScenarios(code),
  }, options)
}

export const inputGroupFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "group", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true }),
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) ? "compare" : "skip"),
}

/** The parts each bound Figma set draws. */
const SET_PARTS: Record<string, readonly string[]> = { InputGroup: ["part.root"], InputGroupAddon: ["part.addon"] }

export const inputGroupFigmaReport = (input: ComponentInputs) => figmaParityReport(input, inputGroupFigmaAdapter)
