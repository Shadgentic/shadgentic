// Executable demos of the radio-group examples, keyed by the contract's example ids. Loaded only by the
// radio-group documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import RadioGroupBasic from "./basic"
import RadioGroupDisabledItem from "./disabled-item"
import RadioGroupInvalid from "./invalid"

export const demos: Record<string, ComponentType> = {
  "example.basic": RadioGroupBasic,
  "example.disabled-item": RadioGroupDisabledItem,
  "example.invalid": RadioGroupInvalid,
}
