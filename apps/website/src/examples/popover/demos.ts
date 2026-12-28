// Executable demos of the popover examples, keyed by the contract's example ids. Loaded only by the
// popover documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import PopoverBasic from "./basic"
import PopoverForm from "./form"
import PopoverSide from "./side"
import PopoverWithHeader from "./header"

export const demos: Record<string, ComponentType> = {
  "example.basic": PopoverBasic,
  "example.header": PopoverWithHeader,
  "example.form": PopoverForm,
  "example.side": PopoverSide,
}
