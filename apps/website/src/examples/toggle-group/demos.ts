// Executable demos of the toggle-group examples, keyed by the contract's example ids. Loaded only by the
// toggle-group documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ToggleGroupBasic from "./basic"
import ToggleGroupJoined from "./joined"
import ToggleGroupMultiple from "./multiple"
import ToggleGroupVertical from "./vertical"

export const demos: Record<string, ComponentType> = {
  "example.basic": ToggleGroupBasic,
  "example.multiple": ToggleGroupMultiple,
  "example.joined": ToggleGroupJoined,
  "example.vertical": ToggleGroupVertical,
}
