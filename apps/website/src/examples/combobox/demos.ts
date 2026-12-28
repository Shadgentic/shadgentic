// Executable demos of the combobox examples, keyed by the contract's example ids. Loaded only by the
// combobox documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ComboboxBasic from "./basic"
import ComboboxClearable from "./clear"
import ComboboxDisabledItem from "./disabled-item"
import ComboboxEmptyResults from "./empty"
import ComboboxGroups from "./groups"
import ComboboxMultiple from "./multiple"

export const demos: Record<string, ComponentType> = {
  "example.basic": ComboboxBasic,
  "example.groups": ComboboxGroups,
  "example.empty": ComboboxEmptyResults,
  "example.disabled-item": ComboboxDisabledItem,
  "example.multiple": ComboboxMultiple,
  "example.clear": ComboboxClearable,
}
