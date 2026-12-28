// Command parity adapters: the pinned upstream command.tsx on cmdk 1.1.1 (not Base UI). Command is
// cmdk's root; CommandInput puts cmdk's input in an Input Group (input-group.tsx with Input) beside a
// search icon; CommandList, CommandEmpty, CommandGroup (its heading styled through the group's
// **:[[cmdk-group-heading]] rules), CommandItem (with a trailing check icon), CommandSeparator and
// CommandShortcut render cmdk's parts; CommandDialog renders the menu inside the Dialog component
// (dialog.tsx). cmdk marks items data-selected and data-disabled "true" or "false"; shadcn's
// tailwind.css variants read the "true" values. Class lists are built the way the components
// render them (cn of the reused components' classes with command.tsx's).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { DIALOG_SOURCE, DIALOG_SOURCES } from "./dialog.ts"
import { findLayer, withLayer } from "./overlay.ts"
import { INPUT_GROUP_SOURCE, INPUT_GROUP_SOURCES, loadInputGroupCode } from "./input-group.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const COMMAND_SOURCE = "apps/website/src/components/ui/command.tsx"
/** Upstream sources the Command evidence reads besides command.tsx (its cache key): the Dialog, Input Group, Input and Button it renders. */
export const COMMAND_SOURCES = [...new Set([DIALOG_SOURCE, ...DIALOG_SOURCES, INPUT_GROUP_SOURCE, ...INPUT_GROUP_SOURCES])].sort()

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
const PADDING = ["padding-inline-start", "padding-inline-end", "padding-block"]
export const COMMAND_PROPERTIES: [string, string][] = [
  ...pairs("part.root", "background-color", "foreground-color", "radius", ...PADDING),
  ...pairs("part.dialog", "radius", ...PADDING),
  ...pairs("part.input-wrapper", "padding-inline-start", "padding-inline-end", "padding-block-start", "padding-block-end"),
  ...pairs("part.input-group", "height", "radius", "border-width", "border-color", "background-color", "ring-width"),
  ...pairs("part.input", "font-size", "opacity"),
  ...pairs("part.search-icon", "icon-size", "opacity"),
  ...pairs("part.empty", "font-size", "padding-block"),
  ...pairs("part.group", ...PADDING, "foreground-color"),
  ...pairs("part.heading", ...PADDING, "font-size", "font-weight", "foreground-color"),
  ...pairs("part.item", ...PADDING, "gap", "radius", "font-size", "background-color", "foreground-color", "opacity"),
  ...pairs("part.item-icon", "icon-size"),
  ...pairs("part.item-check", "opacity"),
  ...pairs("part.shortcut", "font-size", "foreground-color"),
  ...pairs("part.separator", "background-color", "height"),
]

/** Optional parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const COMMAND_FIXED_PARTS = ["part.list", "part.empty", "part.heading", "part.item", "part.shortcut", "part.separator"].map((id) => ({
  id,
  reason: "Consumer-composed content: no compared declaration of command.tsx reads these parts' presence (a shortcut only hides the item's check icon, a display not compared), so the part's absence changes no compared value of another part (exhaustive independence test). The dialog and the group are enumerated: the items' radius reads the dialog; the items set their own text color (text-command-item-fg), equal to the root's and the group's in both modes.",
}))

export interface CommandLists {
  root: string[]
  inputWrapper: string[]
  inputGroup: string[]
  addon: string[]
  input: string[]
  searchIcon: string[]
  list: string[]
  empty: string[]
  group: string[]
  item: string[]
  check: string[]
  shortcut: string[]
  separator: string[]
  dialog: string[]
  overlay: string[]
}
/** Plus Input Group's and Dialog's own classes, for the equality scenarios. */
export type CommandCode = ComponentCode & CommandLists & { inputGroupAlone: string[]; dialogAlone: string[] }

const plain = (text: string, from: number, what: string) => {
  const m = /className="([^"]+)"/.exec(text.slice(from))
  if (from < 0 || !m) throw new Error(`${COMMAND_SOURCE}: no class list for ${what}.`)
  return m[1]!.split(/\s+/)
}

export async function loadCommandCode(repo: string): Promise<CommandCode> {
  const text = readFileSync(join(repo, COMMAND_SOURCE), "utf8")
  const dialogText = readFileSync(join(repo, DIALOG_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, COMMAND_SOURCE, slot)
  const ig = await loadInputGroupCode(repo)
  const { cn } = codeTools(repo)
  const merge = (...lists: (string[] | string)[]) => cn(...lists.map((l) => (typeof l === "string" ? l : l.join(" ")))).split(/\s+/).filter(Boolean)
  // CommandDialog: <DialogContent className={cn("…", className)}>; DialogContent merges cn(its classes, className).
  const dialogOverride = /<DialogContent\s+className=\{cn\(\s*"([^"]+)"/.exec(text)?.[1]
  const dialogAlone = slotLiterals(dialogText, DIALOG_SOURCE, "dialog-content")
  if (!dialogOverride) throw new Error(`${COMMAND_SOURCE}: no DialogContent class list.`)
  const lists: CommandLists = {
    root: s("command"),
    inputWrapper: plain(text, text.indexOf('data-slot="command-input-wrapper"'), "the input wrapper"),
    inputGroup: merge(ig.root, plain(text, text.indexOf("<InputGroup"), "the input group")),
    addon: ig.addon("inline-start"),
    input: s("command-input"),
    searchIcon: plain(text, text.indexOf("<SearchIcon"), "the search icon"),
    list: s("command-list"),
    empty: s("command-empty"),
    group: s("command-group"),
    item: s("command-item"),
    check: plain(text, text.indexOf("<CheckIcon"), "the check icon"),
    shortcut: s("command-shortcut"),
    separator: s("command-separator"),
    dialog: merge(dialogAlone, dialogOverride),
    overlay: slotLiterals(dialogText, DIALOG_SOURCE, "dialog-overlay"),
  }
  const code = await componentCode(repo, [...Object.values(lists), ig.root, dialogAlone], undefined, { composition: true })
  return { ...code, ...lists, inputGroupAlone: ig.root, dialogAlone }
}

export interface CommandShape {
  selected: boolean
  checked: boolean
  itemDisabled: boolean
  inputDisabled: boolean
  focusVisible: boolean
  dialog: boolean
  /** The item inside a group (with its heading) or directly in the list. */
  group: boolean
}

/**
 * body > [root > (label, input wrapper > input group > (input, addon > search icon), list > sizer >
 * (empty, group > (heading, items > item > (icon, shortcut, check))), separator)], inside the
 * Dialog's portal > (overlay, content > (hidden header, root)) when CommandDialog renders it.
 */
export function commandTree(code: CommandCode, s: CommandShape): ElementSpec {
  const item: ElementSpec = {
    part: "part.item", tag: "div", classes: code.item,
    attrs: { "data-slot": "command-item", "cmdk-item": "", role: "option", "aria-selected": String(s.selected), "aria-disabled": String(s.itemDisabled), "data-selected": String(s.selected), "data-disabled": String(s.itemDisabled), ...(s.checked ? { "data-checked": "true" } : {}) },
    children: [
      { part: "part.item-icon", tag: "svg", classes: [] },
      { part: "part.shortcut", tag: "span", classes: code.shortcut, attrs: { "data-slot": "command-shortcut" } },
      { part: "part.item-check", tag: "svg", classes: code.check },
    ],
  }
  const root: ElementSpec = {
    part: "part.root", tag: "div", classes: code.root, attrs: { tabindex: "-1", "data-slot": "command", "cmdk-root": "" },
    children: [
      { part: "part.label", tag: "label", classes: [], attrs: { "cmdk-label": "" } },
      {
        part: "part.input-wrapper", tag: "div", classes: code.inputWrapper, attrs: { "data-slot": "command-input-wrapper" },
        children: [{
          part: "part.input-group", tag: "div", classes: code.inputGroup, attrs: { "data-slot": "input-group", role: "group" },
          children: [
            { part: "part.input", tag: "input", classes: code.input, attrs: { "data-slot": "command-input", "cmdk-input": "", role: "combobox", "aria-autocomplete": "list", "aria-expanded": "true", type: "text", ...(s.inputDisabled ? { disabled: "" } : {}) }, ...(s.focusVisible ? { focused: true } : {}) },
            { tag: "div", classes: code.addon, attrs: { role: "group", "data-slot": "input-group-addon", "data-align": "inline-start" }, children: [{ part: "part.search-icon", tag: "svg", classes: code.searchIcon }] },
          ],
        }],
      },
      {
        part: "part.list", tag: "div", classes: code.list, attrs: { "data-slot": "command-list", "cmdk-list": "", role: "listbox", tabindex: "-1" },
        children: [{
          tag: "div", classes: [], attrs: { "cmdk-list-sizer": "" },
          children: [
            { part: "part.empty", tag: "div", classes: code.empty, attrs: { "data-slot": "command-empty", "cmdk-empty": "", role: "presentation" } },
            ...(s.group ? [{ part: "part.group", tag: "div", classes: code.group, attrs: { "data-slot": "command-group", "cmdk-group": "", role: "presentation" }, children: [{ part: "part.heading", tag: "div", classes: [], attrs: { "cmdk-group-heading": "", "aria-hidden": "true" } }, { tag: "div", classes: [], attrs: { "cmdk-group-items": "", role: "group" }, children: [item] }] }] : [item]),
            { part: "part.separator", tag: "div", classes: code.separator, attrs: { "data-slot": "command-separator", "cmdk-separator": "", role: "separator" } },
          ],
        }],
      },
    ],
  }
  if (!s.dialog) return { tag: "body", classes: [], children: [root] }
  const content: ElementSpec = { part: "part.dialog", tag: "div", classes: code.dialog, attrs: { "data-slot": "dialog-content", role: "dialog", "data-open": "" }, children: [{ tag: "div", classes: ["sr-only"], attrs: { "data-slot": "dialog-header" } }, root] }
  return { tag: "body", classes: [], children: [{ tag: "div", classes: [], attrs: { "data-base-ui-portal": "" }, children: [{ tag: "div", classes: code.overlay, attrs: { "data-slot": "dialog-overlay", "data-open": "" } }, content] }] }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const commandShapeOf = (a: CanonicalAssignment): CommandShape => ({
  selected: flag(a, "state:state.selected"),
  checked: flag(a, "state:state.checked"),
  itemDisabled: flag(a, "prop:prop.item-disabled"),
  inputDisabled: flag(a, "prop:prop.input-disabled"),
  focusVisible: flag(a, "state:state.focus-visible"),
  dialog: flag(a, "part:part.dialog"),
  group: flag(a, "part:part.group"),
})

/** Compared only while rendered: the dialog in CommandDialog, the group and its heading. */
const applies = (a: CanonicalAssignment, part: string) => (part === "part.dialog" ? flag(a, "part:part.dialog") : part === "part.heading" || part === "part.group" ? flag(a, "part:part.group") : true)

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const INPUT_GROUP_ROOT = ["height", "radius", "border-color", "background-color"]

/**
 * Representative scenarios: CommandInput's Input Group against Input Group's own root (Command's
 * overrides), and CommandDialog's content against Dialog's own content (rounded-xl!, p-0), in both
 * color modes.
 */
export function commandScenarios(code: CommandCode) {
  const values: Record<string, unknown>[] = []
  const base: CommandShape = { selected: false, checked: false, itemDisabled: false, inputDisabled: false, focusVisible: false, dialog: true, group: true }
  const replace = (t: ElementSpec, part: string, classes: string[]): ElementSpec => (t.part === part ? { ...t, classes } : t.children ? { ...t, children: t.children.map((c) => replace(c, part, classes)) } : t)
  for (const dark of [false, true]) {
    const state = { dark, dir: "ltr" } as never
    const tree = commandTree(code, base)
    const command = code.elements(tree, state)
    const group = code.elements(replace(tree, "part.input-group", code.inputGroupAlone), state)
    const dialog = code.elements(replace(tree, "part.dialog", code.dialogAlone), state)
    values.push({ scenario: "CommandInput's input group against Input Group's root", dark, status: "recorded", ...Object.fromEntries(INPUT_GROUP_ROOT.map((q) => [q, { command: json(command, `part.input-group|${q}`), inputGroup: json(group, `part.input-group|${q}`) }])) })
    values.push({ scenario: "CommandDialog's content against Dialog's content", dark, status: "recorded", ...Object.fromEntries(["radius", "padding-inline-start", "padding-block"].map((q) => [q, { command: json(command, `part.dialog|${q}`), dialog: json(dialog, `part.dialog|${q}`) }])) })
  }
  return { coverage: "representative", values }
}

export function commandCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: CommandCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: COMMAND_PROPERTIES, labels: { noParts: "inline", noStates: "rest" }, classes: () => [], tree: (a) => commandTree(code, commandShapeOf(a)), applies, expectedFlags: ["dark", "disabled", "disabled", "focusVisible"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream command.tsx with the dialog.tsx, input-group.tsx, input.tsx and button.tsx classes it renders, merged as cn merges them, and shadcn's tailwind.css variants) of the command root with cmdk's hidden label, the input wrapper with its Input Group, input and search icon, the list with the empty message, a group with its heading and an item with an icon, a shortcut and the check icon, and a separator, inline and inside CommandDialog's Dialog, as a composed tree, over every combination of selected, checked, item-disabled, input-disabled and focus-visible, with the item in a group or directly in the list, in both color modes and directions, at the canonical Menu (Default) configuration. Filtering, ranking, the active item, keyboard navigation, item actions and the dialog's behavior are cmdk and Base UI runtime. Not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size; the command tokens alias the menu tokens at Menu Default (command.tsx has no cn-menu-target or cn-menu-translucent marker).",
      "cmdk 1.1.1 attributes (data-selected and data-disabled \"true\" or \"false\", cmdk-* part attributes) as rendered on the server; shadcn's tailwind.css variants data-selected and data-disabled read the \"true\" values; the input keeps focus while an item is active.",
      "At most one group with its heading and one item, one separator and the empty message in the enumeration; further groups and items are independent siblings (representative scenario).",
    ],
    deferred: [
      { context: "interaction", note: "Typing, filtering and ranking (cmdk's command-score, a custom filter, or none with shouldFilter false), the active item, arrow keys, Home and End, group navigation, vim bindings, Enter running onSelect, the empty message's rendering and IME composition are cmdk runtime (Step 7)." },
      { context: "dialog", note: "CommandDialog's opening, focus, dismissal and focus restoration are Base UI Dialog runtime; any shortcut that opens it is the consumer's (Step 7)." },
    ],
    notes: [
      "The group heading is styled by the group's **:[[cmdk-group-heading]] rules: the evaluator reads cmdk-* attribute tests in composed trees (Step 6e-6).",
      "The check icon is rendered in every item and shown by the consumer's data-checked=\"true\" (cmdk does not set it); with a shortcut it is hidden (display, not compared).",
      "CommandShortcut only displays a key hint; it registers no key binding.",
      "The list's maximum height, scrolling and scroll padding, the separator's negative margins, the dialog's position (top-1/3) and the input group's suppressed shadow are outside the property vocabulary and not compared.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.input-wrapper", "part.input-group", "part.input", "part.search-icon", "part.item-icon", "part.item-check"] },
    representative: commandScenarios(code),
    fixedParts: COMMAND_FIXED_PARTS,
  }, options)
}

// Figma: the parts each component draws.
const SET_PARTS: Record<string, readonly string[]> = {
  Command: ["part.root", "part.input-wrapper"],
  CommandDialog: ["part.dialog"],
  CommandInput: ["part.input-group", "part.input", "part.search-icon"],
  CommandGroup: ["part.group", "part.heading"],
  CommandItem: ["part.item", "part.item-icon", "part.shortcut"],
  CommandSeparator: ["part.separator"],
  CommandEmpty: ["part.empty"],
}
const UNOBSERVED_FOREGROUND = new Set(["part.root", "part.group"])
type Layer = Record<string, any>
/** The text layer whose style a part's typography is read from (an item's label, not its shortcut). */
const textLayer = (o: { layers: ReadonlyMap<string, Layer> }, part: string): Layer | undefined => (part === "part.item" ? findLayer(o.layers.get(part), "label") : undefined)

export const commandFigmaAdapter: FigmaParityAdapter = {
  properties: COMMAND_PROPERTIES,
  unsupported: {
    "foreground-color": "Not observed for the command root and the group (their slots hold instances whose text is not their own).",
    radius: "Not compared for items: the item sets draw items outside a dialog, while the decoder holds the optional dialog present (no Figma property draws its presence), and the code's item radius reads it.",
    "font-size": "Not observed where the text binds two font-size variables over its ranges (Primitives/font-size/sm and command/text/sm): the observation would read their sum.",
  },
  labels: { noParts: "inline", noStates: "default" },
  // The item's check icon is not compared: Figma toggles its layer's visibility (the checked boolean) where the code sets its opacity.
  observe: (o, part, property) => {
    if ((property === "foreground-color" && UNOBSERVED_FOREGROUND.has(part)) || (part === "part.item" && property === "radius")) return undefined
    const sample = property === "font-size" || property === "foreground-color" ? textLayer(o, part) : undefined
    const v = figmaValue(withLayer(o, part, sample), part, property, { framePadding: true })
    return property === "font-size" && v && v.variables.length > 1 ? undefined : v
  },
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) ? "compare" : "skip"),
}

export const commandFigmaReport = (input: ComponentInputs) => figmaParityReport(input, commandFigmaAdapter)
