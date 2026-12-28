// Executable demos of the dropdown-menu examples, keyed by the contract's example ids. Loaded only by the
// dropdown-menu documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import DropdownMenuBasic from "./basic"
import DropdownMenuCheckboxes from "./checkboxes"
import DropdownMenuDestructive from "./destructive"
import DropdownMenuRadioGroupExample from "./radio-group"
import DropdownMenuSubmenu from "./submenu"

export const demos: Record<string, ComponentType> = {
  "example.basic": DropdownMenuBasic,
  "example.checkboxes": DropdownMenuCheckboxes,
  "example.radio-group": DropdownMenuRadioGroupExample,
  "example.submenu": DropdownMenuSubmenu,
  "example.destructive": DropdownMenuDestructive,
}
