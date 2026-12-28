// Executable demos of the toggle examples, keyed by the contract's example ids. Loaded only by the
// toggle documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ToggleBasic from "./basic"
import ToggleOutline from "./outline"
import ToggleSizes from "./sizes"
import ToggleWithText from "./with-text"

export const demos: Record<string, ComponentType> = {
  "example.basic": ToggleBasic,
  "example.outline": ToggleOutline,
  "example.with-text": ToggleWithText,
  "example.sizes": ToggleSizes,
}
