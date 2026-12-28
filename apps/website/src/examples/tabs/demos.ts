// Executable demos of the tabs examples, keyed by the contract's example ids. Loaded only by the
// tabs documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import TabsBasic from "./basic"
import TabsControlled from "./controlled"
import TabsDisabled from "./disabled"
import TabsIcons from "./icons"
import TabsLine from "./line"
import TabsVertical from "./vertical"

export const demos: Record<string, ComponentType> = {
  "example.basic": TabsBasic,
  "example.line": TabsLine,
  "example.vertical": TabsVertical,
  "example.disabled": TabsDisabled,
  "example.icons": TabsIcons,
  "example.controlled": TabsControlled,
}
