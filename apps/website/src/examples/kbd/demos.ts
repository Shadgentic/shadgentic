// Executable demos of the kbd examples, keyed by the contract's example ids. Loaded only by the
// kbd documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import KbdBasic from "./basic"
import KbdGroupExample from "./group"
import KbdInTooltip from "./in-tooltip"

export const demos: Record<string, ComponentType> = {
  "example.basic": KbdBasic,
  "example.group": KbdGroupExample,
  "example.in-tooltip": KbdInTooltip,
}
