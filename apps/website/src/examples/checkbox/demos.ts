// Executable demos of the checkbox examples, keyed by the contract's example ids. Loaded only by the
// checkbox documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import CheckboxBasic from "./basic"
import CheckboxDisabled from "./disabled"
import CheckboxIndeterminate from "./indeterminate"
import CheckboxInvalid from "./invalid"

export const demos: Record<string, ComponentType> = {
  "example.basic": CheckboxBasic,
  "example.indeterminate": CheckboxIndeterminate,
  "example.disabled": CheckboxDisabled,
  "example.invalid": CheckboxInvalid,
}
