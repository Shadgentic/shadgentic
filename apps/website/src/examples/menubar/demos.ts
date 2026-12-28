// Executable demos of the menubar examples, keyed by the contract's example ids. Loaded only by the
// menubar documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import MenubarBasic from "./basic"
import MenubarCheckboxes from "./checkboxes"
import MenubarRadioGroupExample from "./radio-group"
import MenubarSubmenu from "./submenu"

export const demos: Record<string, ComponentType> = {
  "example.basic": MenubarBasic,
  "example.checkboxes": MenubarCheckboxes,
  "example.radio-group": MenubarRadioGroupExample,
  "example.submenu": MenubarSubmenu,
}
