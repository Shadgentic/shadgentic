// Translation of a canonical assignment into the cascade state of code/cascade.ts, derived from
// the code binding: each cascade flag is the condition variable whose binding selector the flag
// tests. A binding selector outside SELECTOR_FLAGS is unsupported and fails. Flags a component
// adapter adds itself (primitive behavior such as Base UI data attributes) are passed in.

import type { CanonicalAssignment, EnumerationScope } from "../parity/enumeration.ts"
import type { CodeState } from "./cascade.ts"

type Obj = Record<string, any>
export type Flag = Exclude<keyof CodeState, "dir">

/** Cascade flags by the selector (and relation) a code binding maps a canonical member to. */
export const SELECTOR_FLAGS: Record<string, Flag> = {
  ":hover": "hover",
  ":focus-visible": "focusVisible",
  ":active": "pressed",
  ":disabled": "disabled",
  '[aria-invalid="true"]': "invalid",
  '[aria-expanded="true"]': "expanded",
  "[aria-haspopup]": "hasPopup",
  '[data-icon="inline-start"]': "iconStart",
  '[data-icon="inline-end"]': "iconEnd",
  ".dark": "dark",
  '[data-disabled="true"] ancestor-group': "groupDisabled",
  ":disabled preceding-peer": "peerDisabled",
  "[data-slot=tooltip-content]": "inTooltip",
}
const DIRECTION = "sg.config.axis.direction"
/** Every flag starts false: button-group, anchor rendering and any flag nobody derives. */
const UNSET = Object.fromEntries([...Object.values(SELECTOR_FLAGS), "buttonGroup", "horizontal", "vertical", "anchor", "inTooltip"].map((f) => [f, false]))

export function selectorOf(params: Obj): string {
  const relation = params.relation ? ` ${params.relation}` : ""
  if (params.pseudo) return `:${params.pseudo}${relation}`
  const attr = params.aria ?? params.data
  if (attr) return `${attr.value === undefined ? `[${attr.name}]` : `[${attr.name}="${attr.value}"]`}${relation}`
  throw new Error(`Unsupported selector ${JSON.stringify(params)}`)
}

export interface Translation {
  toState: (a: CanonicalAssignment) => CodeState
  /** Derived flags, sorted (adapters assert the set they expect). */
  flags: string[]
}

/**
 * `extra` flags come from the component adapter: [variable, value, flag]. Flags nobody derives
 * are false. With `structuralParts`, part presence and data-attribute states are the adapter's
 * element tree. `dir` comes from the direction context mapping (ltr when the component has none).
 */
export function cascadeTranslation(component: Obj, codeBinding: Obj, scope: EnumerationScope, extra: readonly [string, unknown, Flag][] = [], options: { structuralParts?: boolean; structuralStates?: boolean } = {}): Translation {
  const entry = (codeBinding.components as Obj[]).find((c) => c.use.contract === component.id)!
  const flags: [string, unknown, Flag][] = []
  const add = (variable: string, value: unknown, selector: string) => {
    const flag = SELECTOR_FLAGS[selector]
    if (!flag) throw new Error(`Unsupported cascade selector ${selector} for ${variable}.`)
    flags.push([variable, value, flag])
  }
  // Structural components realize data-attribute states (Base UI data-checked, data-disabled)
  // as attributes of the evaluated tree, not as cascade flags.
  // Attribute states without a cascade flag (aria-pressed) are tree attributes too.
  const viaTree = (m: Obj) => (options.structuralStates ?? options.structuralParts) && ("data" in (m.transform.params ?? {}) || ("aria" in (m.transform.params ?? {}) && !SELECTOR_FLAGS[selectorOf(m.transform.params)]))
  for (const m of (entry.states ?? []) as Obj[]) if (!viaTree(m)) add(`state:${m.target.state}`, true, selectorOf(m.transform.params))
  // Structural parts (multi-element components) are elements of the evaluated tree, not flags.
  if (!options.structuralParts) for (const m of (entry.parts ?? []) as Obj[]) if (scope.parts.includes(m.target.part)) add(`part:${m.target.part}`, true, selectorOf(m.transform.params))
  // Derived states reach the element through their source prop: a boolean prop passed to the
  // native attribute of the same name matches its pseudo-class.
  const explicit = new Set(((entry.states ?? []) as Obj[]).map((m) => m.target.state as string))
  for (const s of (component.states ?? []) as Obj[]) {
    // An explicit state mapping wins over the native pseudo-class of the source prop (a Base UI
    // control rendered as a span is never :disabled; it carries data-disabled).
    if (!s.derivedFrom || explicit.has(s.id)) continue
    const prop = ((entry.props ?? []) as Obj[]).find((m) => m.target.prop === s.derivedFrom.prop)
    if (!prop) throw new Error(`${codeBinding.id} does not map ${s.derivedFrom.prop}.`)
    add(`prop:${s.derivedFrom.prop}`, s.derivedFrom.in[0], `:${prop.name}`)
  }
  for (const m of (codeBinding.modes ?? []) as Obj[])
    for (const [value, selector] of Object.entries(m.values as Record<string, string>)) if (selector !== ":root" && (component.contexts ?? []).includes(m.axis)) add(`context:${m.axis}`, value, selector)
  flags.push(...extra)
  const directionValues = new Map<string, "ltr" | "rtl">((((entry.contexts ?? []) as Obj[]).find((m) => m.target.context === DIRECTION)?.values as Obj[] ?? []).map((v) => [v.canonical[0], v.platform[0]]))
  const hasDirection = (component.contexts ?? []).includes(DIRECTION)
  return {
    flags: flags.map((f) => f[2]).sort(),
    toState(a) {
      const state = { ...UNSET, dir: hasDirection ? directionValues.get(a.contexts.get(DIRECTION)!)! : "ltr" } as CodeState
      for (const [variable, value, flag] of flags) (state as unknown as Record<string, unknown>)[flag] = a.variables.get(variable) === value
      if (!state.dir) throw new Error(`No direction for ${a.contexts.get(DIRECTION)}.`)
      return state
    },
  }
}
