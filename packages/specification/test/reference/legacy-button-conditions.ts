// The Button condition evaluation used before Step 6a-3, kept only as the test reference the
// shared validation condition engine must reproduce. Production code no longer uses it.

type Obj = Record<string, any>

const STATES = ["hover", "focus-visible", "pressed", "disabled", "invalid", "expanded", "popup-trigger"] as const
type StateName = (typeof STATES)[number]

export interface Assignment {
  variant: string
  size: string
  mode: "light" | "dark"
  dir: "ltr" | "rtl"
  iconStart: boolean
  iconEnd: boolean
  states: ReadonlySet<StateName>
}

export function describe(a: Assignment): string {
  const slots = [a.iconStart ? "icon-start" : "", a.iconEnd ? "icon-end" : ""].filter(Boolean).join("+") || "no-icons"
  return `${a.variant}/${a.size}/${a.mode}/${a.dir}/${slots}/${[...a.states].sort().join("+") || "rest"}`
}

/** Evaluates the contract condition grammar for one assignment. */
export function holds(c: Obj, a: Assignment): boolean {
  if (c.all) return (c.all as Obj[]).every((x) => holds(x, a))
  if (c.any) return (c.any as Obj[]).some((x) => holds(x, a))
  if (c.not) return !holds(c.not, a)
  if (c.prop) {
    const value = c.prop === "prop.variant" ? a.variant : c.prop === "prop.size" ? a.size : c.prop === "prop.disabled" ? a.states.has("disabled") : undefined
    if (value === undefined) throw new Error(`Unsupported prop condition ${c.prop}`)
    return (c.in as unknown[]).includes(value)
  }
  if (c.state) return a.states.has((c.state as string).slice("state.".length) as StateName)
  if (c.context) {
    const value =
      c.context === "sg.config.axis.color-mode" ? `sg.config.color-mode.${a.mode}` : c.context === "sg.config.axis.direction" ? `sg.config.direction.${a.dir}` : c.context === "sg.config.axis.button-group" ? "sg.config.button-group.standalone" : undefined
    if (value === undefined) throw new Error(`Unsupported context ${c.context}`)
    return (c.in as string[]).includes(value)
  }
  if (c.part) return (c.part === "part.icon-start" ? a.iconStart : c.part === "part.icon-end" ? a.iconEnd : true) === c.present
  throw new Error(`Unsupported condition ${JSON.stringify(c)}`)
}

/** The highest-priority contract binding for a part and property, if any. */
export function contractWinner(bindings: readonly Obj[], a: Assignment, part: string, property: string): Obj | undefined {
  return bindings.filter((b) => b.part === part && b.property === property && (!b.when || holds(b.when, a))).sort((x, y) => y.priority - x.priority)[0]
}


/** The Figma state option to canonical states mapping used before Step 6a-3 (D3 simulation for `active`). */
export const FIGMA_STATES: Record<string, string[]> = {
  enabled: [],
  hover: ["hover"],
  focus: ["focus-visible"],
  active: ["hover", "pressed"],
  disabled: ["disabled"],
  invalid: ["invalid"],
}

/** The Figma assignment of one variant used before Step 6a-3. */
export const assignmentOf = (variant: Obj, mode: "light" | "dark", iconStart: boolean, iconEnd: boolean): Assignment => ({
  variant: variant.props.variant,
  size: variant.props.size,
  mode,
  dir: variant.props.dir,
  iconStart,
  iconEnd,
  states: new Set(FIGMA_STATES[variant.props.state] as never[]),
})
