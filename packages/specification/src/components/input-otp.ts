// Input OTP parity adapters: the pinned upstream input-otp.tsx (InputOTP on the input-otp package's
// OTPInput, InputOTPGroup, InputOTPSlot and InputOTPSeparator) and the read-only Figma Input OTP
// sets. OTPInput renders a container (data-input-otp-container) holding the consumer's composition
// and, last, a wrapper with the one native input (data-slot=input-otp). Slots are visual: their
// character, active flag and fake caret come from the input's context at runtime; here they are
// tree attributes (data-active, aria-invalid on the slots, as upstream's invalid example marks
// them) and the caret element of an active slot. Typing, selection, paste and autofill are the
// package's runtime behavior and are not evaluated (Step 7).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const INPUT_OTP_SOURCE = "apps/website/src/components/ui/input-otp.tsx"
/** Installed packages whose rendering the tree describes (the evidence key records their versions). */
export const INPUT_OTP_PACKAGES = ["input-otp"]

const SLOT = ["height", "width", "border-block-start-width", "border-color", "background-color", "font-size", "ring-width", "ring-color"]
const PROPERTIES: [string, string][] = [
  ["part.root", "opacity"],
  ["part.root", "gap"],
  ["part.group", "radius"],
  ["part.group", "ring-width"],
  ["part.group", "ring-color"],
  ...SLOT.map((p) => ["part.slot", p] as [string, string]),
  ...["width", "height", "background-color", "animation-name"].map((p) => ["part.caret", p] as [string, string]),
  ["part.separator-icon", "icon-size"],
]

export type InputOtpCode = ComponentCode & { root: string[]; input: string[]; group: string[]; slot: string[]; caretBox: string[]; caret: string[]; separator: string[] }

export async function loadInputOtpCode(repo: string): Promise<InputOtpCode> {
  const text = readFileSync(join(repo, INPUT_OTP_SOURCE), "utf8")
  const literal = (re: RegExp, what: string) => {
    const m = re.exec(text)?.[1]
    if (!m) throw new Error(`${INPUT_OTP_SOURCE}: no ${what} class list.`)
    return m.split(/\s+/).filter(Boolean)
  }
  // OTPInput puts containerClassName on its container and className on the native input.
  const root = literal(/containerClassName=\{cn\(\s*"([^"]+)"/, "container")
  const input = literal(/spellCheck=\{false\}\s*className=\{cn\("([^"]+)"/, "input")
  const group = slotLiterals(text, INPUT_OTP_SOURCE, "input-otp-group")
  const slot = slotLiterals(text, INPUT_OTP_SOURCE, "input-otp-slot")
  const caretBox = literal(/hasFakeCaret && \(\s*<div className="([^"]+)"/, "caret wrapper")
  const caret = literal(/<div className="([^"]*animate-caret-blink[^"]*)"/, "caret")
  const separator = literal(/data-slot="input-otp-separator"\s*className="([^"]+)"/, "separator")
  const code = await componentCode(repo, [root, input, group, slot, caretBox, caret, separator], undefined, { composition: true })
  return { ...code, root, input, group, slot, caretBox, caret, separator }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

export interface OtpShape {
  /** Slots per group; one entry without groups lays the slots directly in the container. */
  groups: number[]
  grouped: boolean
  separators: boolean
  /** The evaluated slot: [group, index in group]. */
  at?: [number, number]
  active?: boolean
  invalid?: boolean
  disabled?: boolean
}

/** An InputOTP composition as OTPInput renders it: the container, the consumer's children, then the input wrapper. */
export function otpTree(code: InputOtpCode, s: OtpShape): ElementSpec {
  const slotEl = (g: number, i: number): ElementSpec => {
    const evaluated = s.at?.[0] === g && s.at[1] === i
    const active = evaluated && s.active === true
    return {
      ...(evaluated ? { part: "part.slot" } : {}),
      tag: "div",
      classes: code.slot,
      attrs: { "data-slot": "input-otp-slot", "data-active": String(active), ...(s.invalid ? { "aria-invalid": "true" } : {}) },
      // The fake caret of an active, empty slot.
      children: active ? [{ tag: "div", classes: code.caretBox, children: [{ part: "part.caret", tag: "div", classes: code.caret }] }] : [],
    }
  }
  const children: ElementSpec[] = []
  s.groups.forEach((n, g) => {
    if (g > 0 && s.separators) children.push({ part: "part.separator", tag: "div", classes: code.separator, attrs: { "data-slot": "input-otp-separator", role: "separator" }, children: [{ part: "part.separator-icon", tag: "svg", classes: [] }] })
    const slots = Array.from({ length: n }, (_, i) => slotEl(g, i))
    if (s.grouped) children.push({ ...(g === 0 ? { part: "part.group" } : {}), tag: "div", classes: code.group, attrs: { "data-slot": "input-otp-group" }, children: slots })
    else children.push(...slots)
  })
  const input: ElementSpec = { part: "part.input", tag: "input", classes: code.input, attrs: { "data-slot": "input-otp", "data-input-otp": "", autocomplete: "one-time-code", inputmode: "numeric", ...(s.disabled ? { disabled: "" } : {}) } }
  return { part: "part.root", tag: "div", classes: code.root, attrs: { "data-input-otp-container": "" }, children: [...children, { tag: "div", classes: [], children: [input] }] }
}

/** A representative six-character input: two groups of three slots (separated when present), or six ungrouped slots; the first slot is evaluated. */
export function inputOtpTree(code: InputOtpCode, a: CanonicalAssignment): ElementSpec {
  const grouped = flag(a, "part:part.group")
  const separators = flag(a, "part:part.separator")
  return otpTree(code, { groups: grouped || separators ? [3, 3] : [6], grouped, separators, at: [0, 0], active: flag(a, "state:state.active"), invalid: flag(a, "state:state.invalid"), disabled: flag(a, "prop:prop.disabled") })
}

/** Group properties need a group; the caret exists only in an active slot; the icon only with a separator. */
const applies = (a: CanonicalAssignment, part: string) =>
  part === "part.group" ? flag(a, "part:part.group") : part === "part.caret" ? flag(a, "state:state.active") : part === "part.separator-icon" ? flag(a, "part:part.separator") : true

const px = (v: { value?: { kind: string; px?: number; n?: number } } | undefined) => (v?.value?.kind === "length" ? v.value.px : v?.value?.kind === "number" && v.value.n === 0 ? 0 : v?.value ? JSON.stringify(v.value) : null)
const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"]
const SIDES = ["top", "right", "bottom", "left"]
const position = (n: number, i: number) => (n === 1 ? "single" : i === 0 ? "first" : i === n - 1 ? "last" : "middle")

/** Corner radii and border widths of every slot of a composition (physical, as upstream declares them). */
function slotGeometry(code: InputOtpCode, s: OtpShape, dir: "ltr" | "rtl") {
  return s.groups.flatMap((n, g) =>
    Array.from({ length: n }, (_, i) => {
      const m = code.elements(otpTree(code, { ...s, at: [g, i] }), { dark: false, dir } as CodeState)
      return { group: g, index: i, position: s.grouped ? position(n, i) : "ungrouped", cornerRadii: CORNERS.map((c) => px(m.get(`part.slot|radius-${c}`))), borderWidths: SIDES.map((x) => px(m.get(`part.slot|border-${x}-width`))) }
    }),
  )
}

/**
 * Representative scenarios: slot geometry by position in groups of one to four slots and in both
 * directions; consumer-defined lengths (4, 6 and 8 characters in two groups); ungrouped slots; and
 * the container gap the base-nova style intends (cn-input-otp).
 */
export function inputOtpScenarios(code: InputOtpCode) {
  const positions = (["ltr", "rtl"] as const).flatMap((dir) => [1, 2, 3, 4].flatMap((n) => slotGeometry(code, { groups: [n], grouped: true, separators: false }, dir).map((g) => ({ scenario: "slot position", dir, slots: n, status: "recorded", ...g }))))
  const lengths = [4, 6, 8].map((maxLength) => {
    const half = maxLength / 2
    const geometry = slotGeometry(code, { groups: [half, half], grouped: true, separators: true }, "ltr")
    return { scenario: "length", maxLength, groups: [half, half], status: "recorded", rounded: geometry.filter((x) => x.cornerRadii.some((r) => typeof r === "number" && r > 0)).map((x) => `${x.group}:${x.index}`) }
  })
  const ungrouped = slotGeometry(code, { groups: [3], grouped: false, separators: false }, "ltr").map((g) => ({ scenario: "ungrouped slots", status: "recorded", ...g }))
  const gap = px(code.elements(otpTree(code, { groups: [3, 3], grouped: true, separators: true }), { dark: false, dir: "ltr" } as CodeState).get("part.root|gap"))
  return { coverage: "representative", values: [...positions, ...lengths, ...ungrouped, { scenario: "container gap", status: "recorded", gap, unrepresented: code.unrepresentedClasses.filter((c) => c.startsWith("cn-")) }] }
}

export function inputOtpCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: InputOtpCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "slots", noStates: "rest" }, classes: () => [], tree: (a) => inputOtpTree(code, a), applies, expectedFlags: ["dark", "disabled", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream input-otp.tsx) of a representative six-character input as input-otp 1.4.2 renders it (container, groups, slots, separator, native input) over every presence of groups and separators and combination of the active slot, invalid slots and the disabled input, as a composed tree. Slot geometry by position, consumer-defined lengths and ungrouped slots are representative scenarios. Not runtime behavior (typing, selection, paste, autofill, the caret's blinking) and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "input-otp 1.4.2 (installed, the version the pinned upstream lock resolves): the container's last child wraps the native input.", "The evaluated slot is the first; the active slot is empty (the fake caret renders); invalid marks every slot, as upstream's invalid example does."],
    deferred: [
      { context: "input behavior", note: "Character entry, deletion, arrow keys, selection (which slots are active), paste (pattern and pasteTransformer), onComplete, one-time-code autofill and the password-manager badge are input-otp runtime behavior (Step 7)." },
      { context: "caret animation", note: "The caret's animation is evaluated as a declared keyframes name (caret-blink, tw-animate-css); blinking, its timing and reduced motion are runtime (Step 7)." },
    ],
    notes: ["Character presence changes no static style: a slot's text is its content. The character color is inherited.", "Slot corners (first:rounded-l-lg, last:rounded-r-lg) and inline borders (border-r, first:border-l) are physical and follow position (scenarios; OI-002).", "has-aria-invalid:border-destructive sets a group border color without a border width: it draws nothing.", "transition-all, z-10 and outline-none are layout or rendering."],
    // The character, the caret and the separator icon have no part attribute (code binding).
    expectedScope: { fixedContexts: [], assumedPresent: ["part.char", "part.caret", "part.separator-icon"] },
    representative: inputOtpScenarios(code),
  }, options)
}

export const inputOtpFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "slots", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) ? "compare" : "skip"),
}

/** The parts each bound Figma set draws. */
const SET_PARTS: Record<string, readonly string[]> = { InputOTP: ["part.root"], InputOTPGroup: ["part.group"], InputOTPSlot: ["part.slot", "part.caret"] }

/** The composition relationship each drawn position simulates (dev.otp-slot-position). */
const RELATIONSHIP: Record<string, string> = { first: "first child of its group", middle: "neither first nor last child", last: "last child of its group", single: "first and last child (the canonical standalone slot)" }

/** The Figma report; with the InputOTPSlot set bound, its drawn slot positions are recorded (canonically composition, see the code scenarios). */
export function inputOtpFigmaReport(input: ComponentInputs) {
  const report = figmaParityReport(input, inputOtpFigmaAdapter)
  const set = input.sets.find((s) => s.entry.set.name === "InputOTPSlot")
  if (!set) return report
  const values = (set.snapshot.variants as Record<string, any>[])
    .filter((v) => v.props.state === "default" && v.props.size === "default")
    .map((v) => ({ scenario: "slot position", position: v.props.position, relationship: RELATIONSHIP[v.props.position as string], status: "recorded", cornerRadii: v.root.radius, borderWidths: v.root.stroke }))
  return { ...report, representative: { property: "slot corners and borders by position", coverage: "presets", values } }
}
