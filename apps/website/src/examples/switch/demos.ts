// Executable demos of the switch examples, keyed by the contract's example ids. Loaded only by the
// switch documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import SwitchBasic from "./basic"
import SwitchDisabled from "./disabled"
import SwitchSmall from "./small"

export const demos: Record<string, ComponentType> = {
  "example.basic": SwitchBasic,
  "example.small": SwitchSmall,
  "example.disabled": SwitchDisabled,
}
