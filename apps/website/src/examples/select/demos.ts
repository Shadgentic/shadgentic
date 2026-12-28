// Executable demos of the select examples, keyed by the contract's example ids. Loaded only by the
// select documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import SelectBasic from "./basic"
import SelectDisabledItem from "./disabled-item"
import SelectGroups from "./groups"
import SelectPlaceholder from "./placeholder"
import SelectScrollable from "./scrollable"
import SelectSmall from "./small"

export const demos: Record<string, ComponentType> = {
  "example.basic": SelectBasic,
  "example.placeholder": SelectPlaceholder,
  "example.groups": SelectGroups,
  "example.disabled-item": SelectDisabledItem,
  "example.scrollable": SelectScrollable,
  "example.small": SelectSmall,
}
