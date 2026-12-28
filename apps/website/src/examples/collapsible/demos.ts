// Executable demos of the collapsible examples, keyed by the contract's example ids. Loaded only by the
// collapsible documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import CollapsibleBasic from "./basic"
import CollapsibleControlled from "./controlled"
import CollapsibleDisabled from "./disabled"
import CollapsibleKeepMounted from "./keep-mounted"

export const demos: Record<string, ComponentType> = {
  "example.basic": CollapsibleBasic,
  "example.controlled": CollapsibleControlled,
  "example.disabled": CollapsibleDisabled,
  "example.keep-mounted": CollapsibleKeepMounted,
}
