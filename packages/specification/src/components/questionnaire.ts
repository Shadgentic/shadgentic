// Questionnaire parity adapters: the pinned upstream questionnaire.tsx (one class list per part, the
// choice's indicator, dot, check, label and shortcut as plain className strings, the four action
// buttons styled by Button's buttonVariants) over the @shadcn/react 0.3.1 Questionnaire primitive,
// whose data attributes the tree reproduces (data-type, data-checked, data-disabled, data-invalid,
// data-shortcut), and the read-only Figma Questionnaire sets. Choice states are independent: a
// choice can be checked, invalid, disabled, hovered and focused at once.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { INPUT_SOURCE } from "./input.ts"
import { MD } from "./text-control.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, staticClasses, type ComponentInputs } from "./shared.ts"

export const QUESTIONNAIRE_SOURCE = "apps/website/src/components/ui/questionnaire.tsx"
/** Upstream sources the Questionnaire evidence reads besides questionnaire.tsx (its cache key): the actions are styled by buttonVariants; the freeform input is compared with Input. */
export const QUESTIONNAIRE_SOURCES = [BUTTON_SOURCE, INPUT_SOURCE]
/** The primitive the component renders: its installed version is in the evidence key. */
export const QUESTIONNAIRE_PACKAGES = ["@shadcn/react"]

/** The canonical viewport is at or above the md breakpoint, so the sm and md rules apply. */
const MEDIA = ["media (width >= 40rem)", MD]
const BUTTON_VARIANTS = ["default", "outline", "secondary", "ghost", "destructive", "link"]
const BUTTON_SIZES = ["default", "xs", "sm", "lg", "icon", "icon-xs", "icon-sm", "icon-lg"]
const ACTIONS = ["previous", "skip", "next", "submit"] as const

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
const INLINE = ["padding-inline-start", "padding-inline-end"]
export const QUESTIONNAIRE_PROPERTIES: [string, string][] = [
  ...pairs("part.root", "gap"),
  ...pairs("part.progress", "foreground-color", "font-size", "line-height", "font-weight"),
  ...pairs("part.item", "gap"),
  ...pairs("part.title", "font-size", "font-weight"),
  ...pairs("part.description", "foreground-color", "font-size", "line-height"),
  ...pairs("part.choices", "gap"),
  ...pairs("part.choice", "background-color", "border-color", "border-width", "radius", ...INLINE, "padding-block", "gap", "font-size", "ring-width", "ring-color", "opacity"),
  ...pairs("part.indicator", "width", "height", "radius", "border-width", "border-color", "background-color", "foreground-color"),
  ...pairs("part.indicator-dot", "width", "height", "radius", "background-color"),
  ...pairs("part.indicator-check", "icon-size"),
  ...pairs("part.choice-label", "gap"),
  ...pairs("part.choice-description", "foreground-color"),
  ...pairs("part.shortcut", "width", "height", "radius", "border-width", "border-color", "background-color", "foreground-color", "font-size", "font-weight"),
  ...pairs("part.input", "height", "background-color", "border-color", "border-width", "radius", ...INLINE, "padding-block", "font-size", "ring-width", "ring-color", "opacity"),
  ...pairs("part.error", "foreground-color", "font-size", "line-height"),
  ...pairs("part.actions", "gap"),
]
/** Button properties compared between an action button and a standalone Button of its variant and size. */
const BUTTON_PROPERTIES = ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight"]
/** Input properties compared between the freeform input and the Input component. */
const INPUT_PROPERTIES = ["height", "background-color", "border-color", "border-width", "radius", "padding-inline-start", "padding-inline-end", "padding-block", "font-size", "ring-width", "ring-color", "opacity"]

const FIXED_REASON =
  "Consumer-composed: no compared declaration of questionnaire.tsx or button.tsx reads this part's presence (the title's margin before a missing description, [&:not(:has(~[data-slot=questionnaire-description]))]:mb-4, is an unsupported selector and the margin is not compared; the indicator's and shortcut's offsets beside a choice description, group-has-data-[slot=questionnaire-choice-description]/questionnaire-choice:translate-y-0.5, are translations, which are not compared and are the only other values a choice description's absence changes), so the part's absence changes no compared value of another part (exhaustive independence test)."
/** Parts QuestionnaireChoice renders itself with every choice (not consumer-composed): present whenever a choice is. */
export const QUESTIONNAIRE_CHOICE_STRUCTURE = ["part.choice-input", "part.indicator", "part.indicator-dot", "part.indicator-check", "part.choice-label"]
const STRUCTURE_REASON = "Rendered by QuestionnaireChoice itself with every choice (questionnaire.tsx), not composed by the consumer: present whenever a choice is present, so its absence alone does not occur (the choice's removal, tested for independence, removes it)."
/** Parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const QUESTIONNAIRE_FIXED_PARTS = [
  "part.progress", "part.title", "part.description", "part.choices", "part.choice", "part.choice-input", "part.indicator", "part.indicator-dot", "part.indicator-check",
  "part.choice-label", "part.choice-description", "part.shortcut", "part.input", "part.error", "part.actions", "part.previous", "part.skip", "part.next", "part.submit",
].map((id) => ({ id, reason: QUESTIONNAIRE_CHOICE_STRUCTURE.includes(id) ? STRUCTURE_REASON : FIXED_REASON }))
/** Parts a removal takes with it (descendants in the tree): the independence test excludes them. */
export const QUESTIONNAIRE_DESCENDANTS: Record<string, string[]> = {
  "part.choices": ["part.choice", "part.choice-input", "part.indicator", "part.indicator-dot", "part.indicator-check", "part.choice-label", "part.choice-description", "part.shortcut"],
  "part.choice": ["part.choice-input", "part.indicator", "part.indicator-dot", "part.indicator-check", "part.choice-label", "part.choice-description", "part.shortcut"],
  "part.indicator": ["part.indicator-dot", "part.indicator-check"],
  "part.choice-label": ["part.choice-description"],
  "part.actions": ["part.previous", "part.skip", "part.next", "part.submit"],
}

interface Lists {
  root: string[]; progress: string[]; item: string[]; title: string[]; description: string[]; choices: string[]; choice: string[]; choiceInput: string[]
  indicator: string[]; dot: string[]; check: string[]; label: string[]; choiceDescription: string[]; shortcut: string[]; inputWrapper: string[]; input: string[]
  error: string[]; actions: string[]; previous: string[]; skip: string[]; next: string[]; submit: string[]
}
export type QuestionnaireCode = ComponentCode & Lists & { button: (variant: string, size: string) => string[]; inputComponent: string[] }

/** The class list of an element whose className is a plain string literal (not cn): `data-slot="…"` then `className="…"`. */
const literalClasses = (text: string, file: string, slot: string) => {
  const m = new RegExp(`data-slot="${slot}"\\s+className="([^"]+)"`).exec(text)
  if (!m) throw new Error(`${file}: the class list of ${slot} cannot be read statically.`)
  return m[1]!.split(/\s+/).filter(Boolean)
}

export async function loadQuestionnaireCode(repo: string): Promise<QuestionnaireCode> {
  const text = readFileSync(join(repo, QUESTIONNAIRE_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, QUESTIONNAIRE_SOURCE, `questionnaire${slot ? `-${slot}` : ""}`)
  const l = (slot: string) => literalClasses(text, QUESTIONNAIRE_SOURCE, `questionnaire-${slot}`)
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  // The action buttons render cn(buttonVariants({ size, variant }), "<placement>", className).
  const lists: Lists = {
    root: s(""), progress: s("progress"), item: s("item"), title: s("title"), description: s("description"), choices: s("choices"), choice: s("choice"),
    choiceInput: l("choice-input"), indicator: l("choice-indicator"), dot: l("choice-indicator-dot"), check: l("choice-indicator-check"), label: l("choice-label"),
    choiceDescription: s("choice-description"), shortcut: l("choice-shortcut"), inputWrapper: l("input-wrapper"), input: s("input"), error: s("error"), actions: s("actions"),
    previous: s("previous"), skip: s("skip"), next: s("next"), submit: s("submit"),
  }
  const buttons = BUTTON_VARIANTS.flatMap((variant) => BUTTON_SIZES.map((size) => button.build({ variant, size })))
  const inputComponent = staticClasses(readFileSync(join(repo, INPUT_SOURCE), "utf8"), INPUT_SOURCE)
  const code = await componentCode(repo, [...Object.values(lists), ...buttons, inputComponent], undefined, { media: MEDIA, composition: true })
  return { ...code, ...lists, button: (variant, size) => button.build({ variant, size }), inputComponent }
}

export interface QuestionnaireShape {
  shortcuts: string
  variant: string
  size: string
  multiple: boolean
  checked: boolean
  invalid: boolean
  disabled: boolean
  focus: boolean
  /** Fixed parts, present in the enumeration; the independence test removes each (keyed by part id). */
  absent?: ReadonlySet<string>
}

/**
 * questionnaire (form) > progress, item (fieldset) > (title (legend), description, choices > choice
 * (label) > (choice-input, indicator > (dot, check), choice-label > choice-description, shortcut),
 * input wrapper > input, error), actions > (previous, skip, next, submit). One item, one choice:
 * the questionnaire's first and only item, so the primitive shows Submit and hides Previous and Next
 * (hidden buttons keep their classes; they are rendered for the comparison of their presentation).
 */
export function questionnaireTree(code: QuestionnaireCode, s: QuestionnaireShape): ElementSpec {
  const has = (part: string) => !s.absent?.has(part)
  const el = (part: string, tag: string, classes: string[], attrs: Record<string, string>, children: ElementSpec[] = [], extra: Partial<ElementSpec> = {}): ElementSpec[] =>
    has(part) ? [{ part, tag, classes, attrs, children, ...extra }] : []
  const type = s.multiple ? "checkbox" : "radio"
  const key = s.shortcuts === "numbers" ? "1" : "A"
  const flags = { ...(s.disabled ? { "data-disabled": "" } : {}), ...(s.invalid ? { "data-invalid": "" } : {}) }
  const choice = el("part.choice", "label", code.choice, { "data-slot": "questionnaire-choice", "data-type": type, ...(s.checked ? { "data-checked": "" } : { "data-unchecked": "" }), ...flags, ...(has("part.shortcut") ? { "data-shortcut": key } : {}) }, [
    ...el("part.choice-input", "input", code.choiceInput, { "data-slot": "questionnaire-choice-input", type, ...(s.checked ? { "data-checked": "", checked: "" } : { "data-unchecked": "" }), ...flags, ...(s.disabled ? { disabled: "" } : {}), ...(s.invalid ? { "aria-invalid": "true" } : {}) }, [], s.focus ? { focused: true } : {}),
    ...el("part.indicator", "span", code.indicator, { "aria-hidden": "true", "data-slot": "questionnaire-choice-indicator" }, [
      ...el("part.indicator-dot", "span", code.dot, { "data-slot": "questionnaire-choice-indicator-dot" }),
      ...el("part.indicator-check", "svg", code.check, { "data-slot": "questionnaire-choice-indicator-check" }),
    ]),
    ...el("part.choice-label", "span", code.label, { "data-slot": "questionnaire-choice-label" }, el("part.choice-description", "span", code.choiceDescription, { "data-slot": "questionnaire-choice-description" })),
    ...el("part.shortcut", "span", code.shortcut, { "aria-hidden": "true", "data-slot": "questionnaire-choice-shortcut" }),
  ])
  const action = (name: (typeof ACTIONS)[number], visible: boolean) =>
    el(`part.${name}`, "button", [...code.button(s.variant, s.size), ...code[name]], { "data-slot": `questionnaire-${name}`, "data-size": s.size, "data-variant": s.variant, type: name === "submit" ? "submit" : "button", ...(visible ? { "data-visible": "" } : { "data-hidden": "", hidden: "" }) })
  return {
    part: "part.root", tag: "form", classes: code.root, attrs: { "data-slot": "questionnaire", "data-current": "1", "data-total": "1", "data-first": "", "data-last": "", "data-shortcuts": s.shortcuts },
    children: [
      ...el("part.progress", "div", code.progress, { "data-slot": "questionnaire-progress", role: "progressbar" }),
      {
        part: "part.item", tag: "fieldset", classes: code.item, attrs: { "data-slot": "questionnaire-item", "data-active": "", "data-status": s.checked ? "answered" : "unanswered", ...(s.multiple ? { "data-multiple": "" } : {}), ...flags, ...(s.invalid ? { "aria-invalid": "true" } : {}) },
        children: [
          ...el("part.title", "legend", code.title, { "data-slot": "questionnaire-title" }),
          ...el("part.description", "p", code.description, { "data-slot": "questionnaire-description" }),
          ...el("part.choices", "div", code.choices, { "data-slot": "questionnaire-choices", "data-shortcuts": s.shortcuts }, choice),
          ...(has("part.input")
            ? [{ tag: "div", classes: code.inputWrapper, attrs: { "data-slot": "questionnaire-input-wrapper" }, children: el("part.input", "input", code.input, { "data-slot": "questionnaire-input", type: "text", "data-empty": "", ...flags, ...(s.disabled ? { disabled: "" } : {}), ...(s.invalid ? { "aria-invalid": "true" } : {}) }) }]
            : []),
          ...el("part.error", "p", code.error, { "data-slot": "questionnaire-error", ...(s.invalid ? { role: "alert", "data-invalid": "" } : { hidden: "" }) }),
        ],
      },
      ...el("part.actions", "div", code.actions, { "data-slot": "questionnaire-actions" }, [...action("previous", false), ...action("skip", true), ...action("next", false), ...action("submit", true)]),
    ],
  }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const questionnaireShapeOf = (a: CanonicalAssignment): QuestionnaireShape => ({
  shortcuts: a.props.get("prop.shortcuts")!,
  variant: a.props.get("prop.variant")!,
  size: a.props.get("prop.size")!,
  multiple: flag(a, "prop:prop.multiple"),
  checked: flag(a, "state:state.checked"),
  invalid: flag(a, "state:state.invalid"),
  disabled: flag(a, "prop:prop.disabled"),
  focus: flag(a, "state:state.focus-visible"),
})

/**
 * Present parts only; the dot only on a checked radio, the check only on a checked checkbox; the error
 * only while invalid (hidden otherwise). A checked indicator's colors are bound from upstream's classes
 * but are unsupported selectors in code (compared with Figma only); its color is its icon's in Figma.
 */
const applies = (a: CanonicalAssignment, part: string, property?: string, figma = false) => {
  const multiple = flag(a, "prop:prop.multiple") || flag(a, "state:state.multiple")
  const checked = flag(a, "state:state.checked")
  return (
    a.variables.get(`part:${part}`) !== false &&
    (part !== "part.indicator-dot" || (!multiple && checked)) &&
    (part !== "part.indicator-check" || (multiple && checked)) &&
    // The indicator's checked color is not compared in Figma; in code its group-data-checked/questionnaire-choice: rules are read (DSC-156 option A).
    (part !== "part.indicator" || !checked || !figma || property !== "foreground-color") &&
    (part !== "part.error" || flag(a, "state:state.invalid"))
  )
}

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const BASE: QuestionnaireShape = { shortcuts: "letters", variant: "default", size: "default", multiple: false, checked: false, invalid: false, disabled: false, focus: false }

/**
 * Representative:
 * - every action button, at every Button variant and size, equals a standalone Button of that
 *   variant and size (buttonVariants), at rest and hovered, in both color modes;
 * - the freeform input equals the Input component focused, invalid and disabled, in both modes;
 * - in an item of several choices with different states and contents, each choice's values equal
 *   the same choice alone (answer counts and content do not change a choice's presentation).
 */
export function questionnaireScenarios(code: QuestionnaireCode) {
  const values: Record<string, unknown>[] = []
  for (const dark of [false, true]) {
    for (const hover of [false, true]) {
      const state = { dark, dir: "ltr", hover } as CodeState
      for (const name of ACTIONS) {
        const differing = new Set<string>()
        for (const variant of BUTTON_VARIANTS) {
          for (const size of BUTTON_SIZES) {
            const m = code.elements(questionnaireTree(code, { ...BASE, variant, size }), state)
            const alone = code.elements({ tag: "div", classes: code.actions, attrs: { "data-slot": "questionnaire-actions" }, children: [{ part: "part.x", tag: "button", classes: code.button(variant, size), attrs: { type: "button", "data-slot": "button" } }] }, state)
            for (const p of BUTTON_PROPERTIES) if (json(m, `part.${name}|${p}`) !== json(alone, `part.x|${p}`)) differing.add(`${variant}/${size} ${p}`)
          }
        }
        values.push({ scenario: `${name} equals Button at every variant and size (${BUTTON_VARIANTS.length * BUTTON_SIZES.length})${hover ? ", hovered" : ""}`, dark, status: differing.size ? "differs" : "same", ...(differing.size ? { differing: [...differing] } : {}) })
      }
    }
  }
  for (const dark of [false, true]) {
    for (const [label, shape, focused] of [["focused", BASE, true], ["invalid", { ...BASE, invalid: true }, false], ["invalid and focused", { ...BASE, invalid: true }, true], ["disabled", { ...BASE, disabled: true }, false]] as const) {
      const state = { dark, dir: "ltr" } as CodeState
      const tree = questionnaireTree(code, shape)
      const input = tree.children![1]!.children!.find((c) => c.attrs?.["data-slot"] === "questionnaire-input-wrapper")!.children![0]!
      if (focused) input.focused = true
      const m = code.elements(tree, state)
      const attrs = { "data-slot": "input", type: "text", ...(shape.invalid ? { "aria-invalid": "true" } : {}), ...(shape.disabled ? { disabled: "" } : {}) }
      const alone = code.elements({ tag: "div", classes: [], children: [{ part: "part.x", tag: "input", classes: code.inputComponent, attrs, ...(focused ? { focused: true } : {}) }] }, state)
      const differing = INPUT_PROPERTIES.filter((p) => json(m, `part.input|${p}`) !== json(alone, `part.x|${p}`))
      values.push({ scenario: `the freeform input equals Input, ${label}`, dark, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
    }
  }
  // Several answers in one item: each choice equals the same choice alone.
  const choiceProps = QUESTIONNAIRE_PROPERTIES.filter(([p]) => ["part.choice", "part.indicator", "part.indicator-dot", "part.indicator-check", "part.choice-label", "part.choice-description", "part.shortcut"].includes(p))
  const variants: QuestionnaireShape[] = [{ ...BASE, checked: true }, BASE, { ...BASE, disabled: true }, { ...BASE, checked: true, focus: true }, BASE]
  for (const multiple of [false, true]) {
    for (const dark of [false, true]) {
      const state = { dark, dir: "ltr" } as CodeState
      const single = variants.map((v, i) => code.elements(questionnaireTree(code, { ...v, multiple, ...(i === 4 ? { absent: new Set(["part.choice-description", "part.shortcut"]) } : {}) }), state))
      const trees = variants.map((v, i) => questionnaireTree(code, { ...v, multiple, ...(i === 4 ? { absent: new Set(["part.choice-description", "part.shortcut"]) } : {}) }))
      const tree = questionnaireTree(code, { ...BASE, multiple })
      const choices = tree.children![1]!.children!.find((c) => c.part === "part.choices")!
      // Each choice keeps its own parts, renamed so the comparison reads them separately.
      const rename = (e: ElementSpec, i: number): ElementSpec => ({ ...e, ...(e.part ? { part: `${e.part}#${i}` } : {}), children: e.children?.map((c) => rename(c, i)) })
      choices.children = trees.map((t, i) => rename(t.children![1]!.children!.find((c) => c.part === "part.choices")!.children![0]!, i))
      const m = code.elements(tree, state)
      const differing = variants.flatMap((_, i) => choiceProps.filter(([p, q]) => json(m, `${p}#${i}|${q}`) !== json(single[i]!, `${p}|${q}`)).map(([p, q]) => `choice ${i + 1} ${p} ${q}`))
      values.push({ scenario: `each of five choices (checked, plain, disabled, checked and focused, without description or shortcut) equals the same choice alone (${multiple ? "checkboxes" : "radios"})`, dark, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
    }
  }
  return { coverage: "representative", values }
}

export function questionnaireCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: QuestionnaireCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: QUESTIONNAIRE_PROPERTIES, labels: { noParts: "questionnaire", noStates: "rest" }, classes: () => [], tree: (a) => questionnaireTree(code, questionnaireShapeOf(a)), applies, expectedFlags: ["dark", "focusVisible", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream questionnaire.tsx with button.tsx's buttonVariants) of one questionnaire as a composed tree (the form, the progress, one item with its title, description, one choice with its native input, indicator, dot, check, label, description and shortcut, the freeform input and the error, and the actions with the previous, skip, next and submit buttons), with the data attributes the @shadcn/react 0.3.1 primitive renders, over both shortcut sets, single and multiple selection, and every combination of the choice's checked, invalid, disabled, hovered and focused states, in both color modes and directions, at the canonical configuration. The action buttons' Button variants and sizes, the freeform input's relationship to Input and several answers per item are representative scenarios. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size; a viewport at or above the md breakpoint (sm:min-h-0 and md:text-sm apply).",
      "One item and one choice represent every item and choice: the classes do not depend on position, count or text (a representative scenario places five choices in one item).",
      "The data attributes are the primitive's (@shadcn/react 0.3.1): data-type from the item's multiple, data-checked or data-unchecked, data-disabled and data-invalid from the item and the choice, data-shortcut when the questionnaire has shortcuts.",
      "The hovered state is the pointer over the choice; the static hover flag also hovers the action buttons, whose hover is compared only in the representative Button scenario.",
      "The focused state is keyboard focus on the choice's native input; the freeform input's focus is a representative scenario (the freeform input equals Input).",
    ],
    deferred: [
      { context: "item visibility", note: "Only the active item is shown: the primitive renders the others hidden and inert, and hides the navigation buttons that do not apply (Previous on the first item, Next on the last, Skip on required items, Submit before the last). Visibility, inertness and focus movement are runtime (Step 7); the hidden elements' classes are compared as rendered." },
      { context: "title spacing", note: "A title without a following description gets a 16 px bottom margin ([&:not(:has(~[data-slot=questionnaire-description]))]:mb-4): the evaluator does not read a subsequent-sibling :has() inside :not(), so the rule is listed among the unsupported selectors, and margins are outside the property vocabulary; verified in the browser (Step 7)." },
      { context: "checked indicator", note: "A checked choice's indicator fill, border and color and the dot's and check's display are group-data-checked/questionnaire-choice: rules, which Tailwind compiles to an :is() list of the group's data-state=checked and data-checked alternatives followed by a descendant combinator. Since DSC-156 option A (2026-12-17) the evaluator reads that list as either alternative on the named group, and the indicator's checked fill, border and color are compared in code; display is outside the property vocabulary." },
      { context: "hover", note: "As CSS orders the choice's rules, hover's translucent muted background (hover:bg-muted/50) wins over the checked background in light mode, and the dark translucent input background (dark:bg-input/20, and dark:data-checked:bg-muted when checked) wins over hover in dark mode: hovering changes nothing in dark mode. Compared as computed; verified in the browser (Step 7)." },
      { context: "indicator offsets", note: "The indicator and the shortcut key are offset to align with the first line (translate-y-[--spacing(0.45)], or translate-y-0.5 beside a choice description): translations are not compared; verified in the browser (Step 7)." },
      { context: "native inputs", note: "The choice's native radio or checkbox is transparent and covers the choice (absolute inset-0 opacity-0); its selection, keyboard behavior, form value and the input's validity are runtime (Step 7)." },
      { context: "keyboard and shortcuts", note: "Arrow keys, Enter, Ctrl or Cmd with Enter and the letter or number shortcuts are the primitive's runtime behavior (Step 7); the shortcut key's presentation is compared." },
      { context: "workflow", note: "Branching (items' disabled recomputed from earlier answers), persistence (restored through defaultItem, defaultChecked and defaultValue), submission, transport and schema validation are the application's and outside the component." },
    ],
    notes: [
      "The title's and the choice label's leading (leading-snug, a unitless 1.375) and the heading font family are reported, not bound: the font family is outside the property vocabulary and the unitless leading is not compared.",
      "The error's top margin (mt-2) and the choice's and input's minimum heights (min-h-11, 44 px below the sm breakpoint) are reported, not bound: margins and minimum heights are outside the property vocabulary.",
      "The title, the choice and its label have no text color of their own; they inherit the document's foreground.",
      "The right-to-left translation of the indicator and the selection colors (selection:) are listed among the unsupported selectors where the evaluator does not read them.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: questionnaireScenarios(code),
    fixedProps: [
      { id: "prop.input-type", value: "text", reason: "The freeform input's type changes native rendering and validation only; no class of questionnaire.tsx reads it." },
      { id: "prop.variant", value: "default", reason: "The action buttons' variant is Button's (buttonVariants); every variant and size is compared with a standalone Button in a representative scenario." },
      { id: "prop.size", value: "default", reason: "The action buttons' size is Button's (buttonVariants); every variant and size is compared with a standalone Button in a representative scenario." },
    ],
    fixedParts: QUESTIONNAIRE_FIXED_PARTS,
  }, options)
}

// Figma: the parent sets draw their parts as nested instances and slots (their frames' padding and
// gap are read; their text is not); the part sets draw the rest.
const SET_PARTS: Record<string, readonly string[]> = {
  Questionnaire: ["part.root"],
  QuestionnaireProgress: ["part.progress"],
  QuestionnaireItem: ["part.item"],
  QuestionnaireTitle: ["part.title"],
  QuestionnaireDescription: ["part.description"],
  QuestionnaireChoices: ["part.choices"],
  QuestionnaireChoice: ["part.choice", "part.indicator", "part.indicator-dot", "part.indicator-check", "part.choice-label", "part.shortcut"],
  QuestionnaireChoiceDescription: ["part.choice-description"],
  QuestionnaireInput: ["part.input"],
  QuestionnaireError: ["part.error"],
  QuestionnaireActions: ["part.actions"],
  QuestionnairePrevious: [],
  QuestionnaireSkip: [],
  QuestionnaireNext: [],
  QuestionnaireSubmit: [],
}

/** Parts drawn at their canonical size in Figma (fixed frames, not sample content). */
const FIXED_SIZE = new Set(["part.indicator", "part.indicator-dot", "part.shortcut"])

export const questionnaireFigmaAdapter: FigmaParityAdapter = {
  properties: QUESTIONNAIRE_PROPERTIES,
  unsupported: {
    radius: "Not observed for the indicator's dot: Figma draws it as an ellipse, round by its geometry, with no corner radius.",
  },
  labels: { noParts: "questionnaire", noStates: "rest" },
  observe: (o, part, property) => {
    if (part === "part.indicator-dot" && property === "radius") return undefined
    // The choice's text size is its label's (the choice holds no text of its own; in right-to-left variants the shortcut key's text comes first).
    if (part === "part.choice" && property === "font-size") return figmaValue(o, "part.choice-label", property, { framePadding: true })
    return figmaValue(o, part, property, { framePadding: true, width: () => FIXED_SIZE.has(part), height: () => FIXED_SIZE.has(part) || part === "part.input" })
  },
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property, true) ? "compare" : "skip"),
}

export const questionnaireFigmaReport = (input: ComponentInputs) => figmaParityReport(input, questionnaireFigmaAdapter)
