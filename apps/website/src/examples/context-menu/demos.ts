// Executable demos of the context-menu examples, keyed by the contract's example ids. Loaded only by the
// context-menu documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ContextMenuBasic from "./basic"
import ContextMenuCheckboxes from "./checkboxes"
import ContextMenuRadioGroupExample from "./radio-group"
import ContextMenuSubmenu from "./submenu"

export const demos: Record<string, ComponentType> = {
  "example.basic": ContextMenuBasic,
  "example.checkboxes": ContextMenuCheckboxes,
  "example.radio-group": ContextMenuRadioGroupExample,
  "example.submenu": ContextMenuSubmenu,
}
