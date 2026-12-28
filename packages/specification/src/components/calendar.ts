// Calendar parity adapters: the pinned upstream calendar.tsx (react-day-picker's DayPicker with the
// site's class names, buttonVariants navigation buttons and CalendarDayButton, the Button component
// for days) and the read-only Figma Calendar sets. The composed tree is the structure DayPicker
// renders for one month: the root, the navigation, the caption, the weekday header and a week row
// whose first day is evaluated, with the day's state attributes on its cell and button (data-today,
// data-selected, data-outside, data-disabled, data-focused; data-selected-single and data-range-*).
// No date is computed here: which days carry which state is react-day-picker's runtime (Step 7).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { codeParityReport, cvaOf, figmaParityReport, type ComponentInputs } from "./shared.ts"

export const CALENDAR_SOURCE = "apps/website/src/components/ui/calendar.tsx"
/** Upstream sources the Calendar evidence reads besides calendar.tsx (its cache key). */
export const CALENDAR_SOURCES = [BUTTON_SOURCE]
/** Installed packages whose rendering the tree describes (the evidence key records their versions). */
export const CALENDAR_PACKAGES = ["react-day-picker"]

const PROPERTIES: [string, string][] = [
  ["part.root", "background-color"], ["part.root", "padding-inline-start"], ["part.root", "padding-inline-end"], ["part.root", "padding-block"],
  ["part.button-previous", "width"], ["part.button-previous", "height"],
  ["part.caption-label", "font-size"], ["part.caption-label", "font-weight"],
  ["part.weekday", "font-size"], ["part.weekday", "foreground-color"], ["part.weekday", "font-weight"],
  ["part.day", "radius"], ["part.day", "background-color"], ["part.day", "foreground-color"], ["part.day", "opacity"],
  ["part.day-button", "font-weight"], ["part.day-button", "background-color"], ["part.day-button", "foreground-color"], ["part.day-button", "radius"], ["part.day-button", "ring-width"], ["part.day-button", "ring-color"],
  ["part.chevron", "icon-size"],
]

type Lists = Record<string, string[]>
export type CalendarCode = ComponentCode & { lists: Lists; dayButton: string[]; navButton: (variant: string) => string[]; navVariants: Record<string, unknown> }

const split = (s: string) => s.split(/\s+/).filter(Boolean)

/** Calendar's class lists, read statically from the pinned source (classNames entries and the root). */
export async function loadCalendarCode(repo: string): Promise<CalendarCode> {
  const text = readFileSync(join(repo, CALENDAR_SOURCE), "utf8")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  const entry = (key: string) => {
    const m = new RegExp(`\\n\\s+${key}: cn\\(\\s*([\\s\\S]*?)defaultClassNames\\.${key}`).exec(text)
    if (!m) throw new Error(`${CALENDAR_SOURCE}: no classNames.${key}.`)
    return m[1]!
  }
  // String literals of an entry, without those compared in its conditions (captionLayout === "label").
  const literals = (s: string) => [...s.matchAll(/(=== )?"([^"]+)"/g)].filter((x) => !x[1]).map((x) => x[2]!)
  const lists: Lists = {}
  for (const key of ["root", "months", "month", "nav", "month_caption", "dropdowns", "dropdown_root", "dropdown", "month_grid", "weekdays", "weekday", "week", "week_number", "range_start", "range_middle", "range_end", "today", "outside", "disabled", "hidden"])
    lists[key] = [...split(literals(entry(key)).join(" ")), `rdp-${key}`]
  // Conditional entries: caption_label by caption layout, day by week numbers.
  const [captionBase, captionLabel, captionDropdown] = literals(entry("caption_label"))
  if (captionDropdown === undefined) throw new Error(`${CALENDAR_SOURCE}: unexpected caption_label entry.`)
  lists.caption_label = [...split(`${captionBase} ${captionLabel}`), "rdp-caption_label"]
  lists.caption_dropdown = [...split(`${captionBase} ${captionDropdown}`), "rdp-caption_label"]
  const [dayBase, dayWithWeekNumber, day] = literals(entry("day"))
  lists.day = [...split(`${dayBase} ${day}`), "rdp-day"]
  lists.day_week_number = [...split(`${dayBase} ${dayWithWeekNumber}`), "rdp-day"]
  const nav = (key: string) => literals(entry(key))[0]!
  const rootClasses = /className=\{cn\(\s*"(group\/calendar[^"]+)",\s*String\.raw`([^`]+)`,\s*String\.raw`([^`]+)`/.exec(text)
  if (!rootClasses) throw new Error(`${CALENDAR_SOURCE}: no root class list.`)
  lists.calendar = split(rootClasses.slice(1).join(" "))
  const chevron = /className=\{cn\("(size-4)", className\)\}/.exec(text)?.[1]
  if (!chevron) throw new Error(`${CALENDAR_SOURCE}: no chevron class.`)
  lists.chevron = [chevron, "rdp-chevron"]
  const dayButtonLiteral = /function CalendarDayButton[\s\S]*?className=\{cn\(\s*"([^"]+)"/.exec(text)?.[1]
  if (!dayButtonLiteral) throw new Error(`${CALENDAR_SOURCE}: no CalendarDayButton class list.`)
  // CalendarDayButton renders Button (ghost, icon) with cn(its classes, rdp-day, DayPicker's rdp-day_button).
  const dayButton = button.cn(button.build({ variant: "ghost", size: "icon" }).join(" "), dayButtonLiteral, "rdp-day rdp-day_button")
  const navButton = (variant: string) => button.cn(button.build({ variant }).join(" "), nav("button_previous"), "rdp-button_previous")
  const variants = Object.keys(button.variants.variant!)
  const code = await componentCode(repo, [...Object.values(lists), dayButton, ...variants.map(navButton)], undefined, { composition: true })
  return { ...code, lists, dayButton, navButton, navVariants: button.variants.variant! }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

export interface DayShape {
  today?: boolean
  selected?: boolean
  rangeStart?: boolean
  rangeMiddle?: boolean
  rangeEnd?: boolean
  outside?: boolean
  disabled?: boolean
  focused?: boolean
}

/** A day cell and its CalendarDayButton as DayPicker and Calendar render them. */
export function dayElement(code: CalendarCode, d: DayShape, evaluated: boolean, weekNumber = false): ElementSpec {
  const l = code.lists
  const modifiers = [d.today && "today", d.outside && "outside", d.disabled && "disabled", d.rangeStart && "range_start", d.rangeMiddle && "range_middle", d.rangeEnd && "range_end"].filter(Boolean) as string[]
  const cell = [...(weekNumber ? l.day_week_number! : l.day!), ...modifiers.flatMap((m) => l[m]!), ...(d.selected ? ["rdp-selected"] : [])]
  const yes = (v: boolean | undefined) => (v ? "true" : undefined)
  const attrs = (o: Record<string, string | undefined>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Record<string, string>
  const single = Boolean(d.selected && !d.rangeStart && !d.rangeEnd && !d.rangeMiddle)
  return {
    ...(evaluated ? { part: "part.day" } : {}),
    tag: "td",
    classes: cell,
    attrs: attrs({ role: "gridcell", "data-day": "2026-11-12", "aria-selected": yes(d.selected), "data-selected": yes(d.selected), "data-today": yes(d.today), "data-outside": yes(d.outside), "data-disabled": yes(d.disabled), "data-focused": yes(d.focused) }),
    children: [
      {
        ...(evaluated ? { part: "part.day-button" } : {}),
        tag: "button",
        classes: code.dayButton,
        attrs: attrs({ type: "button", "data-slot": "button", "data-day": "11/12/2026", "data-selected-single": d.selected ? String(single) : undefined, "data-range-start": String(Boolean(d.rangeStart)), "data-range-end": String(Boolean(d.rangeEnd)), "data-range-middle": String(Boolean(d.rangeMiddle)), "data-disabled": d.disabled && !d.focused ? "" : undefined, disabled: d.disabled && !d.focused ? "" : undefined, "aria-disabled": d.disabled && d.focused ? "true" : undefined }),
        ...(evaluated && d.focused ? { focused: true } : {}),
      },
    ],
  }
}

export interface CalendarShape {
  captionLayout: string
  buttonVariant: string
  weekNumber?: boolean
  days: DayShape[]
  /** The evaluated day (index in `days`). */
  at?: number
}

/** One month as DayPicker renders it, with Calendar's classes. */
export function calendarTree(code: CalendarCode, s: CalendarShape): ElementSpec {
  const l = code.lists
  const chevron = (evaluated: boolean): ElementSpec => ({ ...(evaluated ? { part: "part.chevron" } : {}), tag: "svg", classes: l.chevron! })
  const navButton = (side: "previous" | "next"): ElementSpec => ({ ...(side === "previous" ? { part: "part.button-previous" } : {}), tag: "button", classes: code.navButton(s.buttonVariant).map((c) => (side === "next" ? c.replace("rdp-button_previous", "rdp-button_next") : c)), attrs: { type: "button", "aria-label": `Go to the ${side} month` }, children: [chevron(side === "previous")] })
  const label = s.captionLayout === "label"
  const caption: ElementSpec = label
    ? { part: "part.caption-label", tag: "span", classes: l.caption_label!, attrs: { role: "status", "aria-live": "polite" } }
    : { tag: "div", classes: l.dropdowns!, children: [{ tag: "span", classes: l.dropdown_root!, children: [{ tag: "select", classes: l.dropdown! }, { part: "part.caption-label", tag: "span", classes: l.caption_dropdown!, attrs: { "aria-hidden": "true" }, children: [{ tag: "svg", classes: l.chevron! }] }] }] }
  const weekday = (evaluated: boolean): ElementSpec => ({ ...(evaluated ? { part: "part.weekday" } : {}), tag: "th", classes: l.weekday!, attrs: { scope: "col" } })
  const week: ElementSpec[] = [...(s.weekNumber ? [{ tag: "th", classes: l.week_number!, attrs: { scope: "row", role: "rowheader" } }] : []), ...s.days.map((d, i) => dayElement(code, d, i === s.at, s.weekNumber))]
  return {
    part: "part.root",
    tag: "div",
    classes: [...l.root!, ...l.calendar!],
    attrs: { "data-slot": "calendar" },
    children: [{
      tag: "div",
      classes: l.months!,
      children: [
        { tag: "nav", classes: l.nav!, attrs: { "aria-label": "Navigation bar" }, children: [navButton("previous"), navButton("next")] },
        { tag: "div", classes: l.month!, children: [
          { tag: "div", classes: l.month_caption!, children: [caption] },
          { tag: "table", classes: l.month_grid!, attrs: { role: "grid" }, children: [
            { tag: "thead", classes: [], children: [{ tag: "tr", classes: l.weekdays!, children: [weekday(true), weekday(false)] }] },
            { tag: "tbody", classes: [], children: [{ tag: "tr", classes: l.week!, children: week }] },
          ] },
        ] },
      ],
    }],
  }
}

const dayOf = (a: CanonicalAssignment): DayShape => ({ today: flag(a, "state:state.today"), selected: flag(a, "state:state.selected"), rangeStart: flag(a, "state:state.range-start"), rangeMiddle: flag(a, "state:state.range-middle"), rangeEnd: flag(a, "state:state.range-end"), outside: flag(a, "state:state.outside"), disabled: flag(a, "state:state.disabled"), focused: flag(a, "state:state.focused") })

/** A week of two days: the evaluated day first, then an unselected neighbor. */
export function calendarAssignmentTree(code: CalendarCode, a: CanonicalAssignment): ElementSpec {
  return calendarTree(code, { captionLayout: a.props.get("prop.caption-layout")!, buttonVariant: a.props.get("prop.button-variant")!, days: [dayOf(a), {}], at: 0 })
}

/**
 * The day button's resting colors and radius are Button's (ghost, icon): Calendar owns its colors
 * for a selected day or a range and its radius for a range. A single selected day's corners depend
 * on its position in the week (a scenario). Weekday and caption values exist in every month.
 */
const applies = (a: CanonicalAssignment, part: string, property?: string) => {
  if (part !== "part.day-button") return true
  const d = dayOf(a)
  if (property === "radius") return Boolean(d.rangeStart || d.rangeMiddle || d.rangeEnd)
  if (property === "background-color" || property === "foreground-color") return Boolean(d.selected || d.rangeStart || d.rangeMiddle || d.rangeEnd)
  return true
}

/**
 * Enum props held at one value in the enumeration: mode adds no class (it decides which days carry
 * which state, react-day-picker's runtime), caption layout styles only the caption and the button
 * variant only the navigation buttons. Their values are covered by scenarios; a test proves no day
 * part value depends on them.
 */
export const CALENDAR_FIXED_PROPS = [
  { id: "prop.mode", value: "single", reason: "adds no class; which days carry which state is react-day-picker runtime" },
  { id: "prop.caption-layout", value: "label", reason: "styles only the caption; every layout is a scenario" },
  { id: "prop.button-variant", value: "ghost", reason: "styles only the navigation buttons; every variant is a scenario" },
]

const px = (v: { value?: { kind: string; px?: number; n?: number } } | undefined) => (v?.value?.kind === "length" ? v.value.px : v?.value?.kind === "number" && v.value.n === 0 ? 0 : v?.value ? JSON.stringify(v.value) : null)

/**
 * Representative scenarios: a selected range across a week (start, middle, end, and a one-day
 * range), the week-number column, the selected day's corners by position in its week, and the
 * navigation chevrons in both directions.
 */
export function calendarScenarios(code: CalendarCode) {
  const LTR = { dark: false, dir: "ltr" } as CodeState
  const range: DayShape[] = [{ selected: true, rangeStart: true }, { selected: true, rangeMiddle: true }, { selected: true, rangeEnd: true }]
  const corners = ["top-left", "top-right", "bottom-right", "bottom-left"]
  const values: Record<string, unknown>[] = []
  for (const [name, days] of [["range of three days", range], ["one-day range", [{ selected: true, rangeStart: true, rangeEnd: true }]]] as const)
    days.forEach((_, i) => {
      const m = code.elements(calendarTree(code, { captionLayout: "label", buttonVariant: "ghost", days: [...days], at: i }), LTR)
      values.push({ scenario: name, index: i, status: "recorded", dayBackground: JSON.stringify(m.get("part.day|background-color")?.value ?? null), buttonRadii: corners.map((c) => px(m.get(`part.day-button|radius-${c}`))), dayRadii: corners.map((c) => px(m.get(`part.day|radius-${c}`))) })
    })
  for (const [position, days, at] of [["first", [{ selected: true }, {}, {}], 0], ["middle", [{}, { selected: true }, {}], 1], ["last", [{}, {}, { selected: true }], 2]] as const)
    for (const weekNumber of [false, true]) {
      const m = code.elements(calendarTree(code, { captionLayout: "label", buttonVariant: "ghost", weekNumber, days: [...days], at }), LTR)
      values.push({ scenario: "selected day corners by position", position, weekNumber, status: "recorded", buttonRadii: corners.map((c) => px(m.get(`part.day-button|radius-${c}`))) })
    }
  const props = ["background-color", "foreground-color", "width", "height", "radius-top-left"]
  for (const variant of Object.keys(code.navVariants)) {
    const m = code.elements(calendarTree(code, { captionLayout: "label", buttonVariant: variant, days: [{}] }), LTR)
    values.push({ scenario: "navigation button variant", variant, status: "recorded", ...Object.fromEntries(props.map((p) => [p, JSON.stringify(m.get(`part.button-previous|${p}`)?.value ?? null)])) })
  }
  for (const layout of ["label", "dropdown", "dropdown-months", "dropdown-years"]) {
    const m = code.elements(calendarTree(code, { captionLayout: layout, buttonVariant: "ghost", days: [{}] }), LTR)
    values.push({ scenario: "caption layout", layout, status: "recorded", fontSize: px(m.get("part.caption-label|font-size")), fontWeight: JSON.stringify(m.get("part.caption-label|font-weight")?.value ?? null) })
  }
  return { coverage: "representative", values }
}

export function calendarCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: CalendarCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "month", noStates: "rest" }, classes: () => [], tree: (a) => calendarAssignmentTree(code, a), applies, expectedFlags: ["dark", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream calendar.tsx with button.tsx) of one month as react-day-picker renders it (root, navigation, caption, weekday header and a week whose first day is evaluated) with the selection mode, caption layout and navigation button variant fixed (each value a scenario; no day part depends on them) over every combination of the day states (today, selected, range start, middle and end, outside, disabled, focused, hover) except the verified exclusions, as a composed tree. Ranges across a week, week numbers and the selected day's corners are representative scenarios. No date is computed: which days carry which state, month layout, locale formatting, selection and keyboard navigation are react-day-picker's runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "react-day-picker 10.0.2 (installed; upstream resolves 9.8.1): the same class-name keys, day attributes and custom components (DSC).", "Show outside days (the Calendar default); no week numbers in the enumeration (scenarios cover them).", "Hover-capable device: rules inside @media (hover: hover) apply when hovered."],
    deferred: [
      { context: "dates and selection", note: "Month layout, today, selection by mode, ranges, disabled and hidden matchers, week start, locale, time zone and navigation between months are react-day-picker runtime behavior (Step 7)." },
      { context: "keyboard and focus", note: "Arrow-key, page and home and end navigation, focus management and date announcements are Step 7." },
    ],
    notes: ["The day button's resting colors and radius are Button's (ghost, icon); Calendar owns them for selected days and ranges.", "Range cells draw an after: bridge (after:bg-muted) to the neighbor; the corner radii are physical (rounded-l, rounded-r: OI-002).", "The navigation chevrons rotate in right-to-left documents (a transform, not compared)."],
    // Optional parts without a part attribute (react-day-picker class names) are assumed present.
    expectedScope: { fixedContexts: [], assumedPresent: ["part.dropdowns", "part.week-number", "part.day-button"] },
    representative: calendarScenarios(code),
    fixedProps: CALENDAR_FIXED_PROPS,
  }, options)
}

export const calendarFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "month", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true }),
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) ? "compare" : "skip"),
}

/** The parts each bound Figma set draws. */
const SET_PARTS: Record<string, readonly string[]> = { Calendar: ["part.root"], CalendarDayButton: ["part.day", "part.day-button"] }

export const calendarFigmaReport = (input: ComponentInputs) => figmaParityReport(input, calendarFigmaAdapter)
