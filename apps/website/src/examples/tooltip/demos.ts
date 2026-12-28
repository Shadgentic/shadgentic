// Executable demos of the tooltip examples, keyed by the contract's example ids. Loaded only by the
// tooltip documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import TooltipBasic from "./basic"
import TooltipProviderGroup from "./provider"
import TooltipSide from "./side"
import TooltipWithKbd from "./kbd"

export const demos: Record<string, ComponentType> = {
  "example.basic": TooltipBasic,
  "example.side": TooltipSide,
  "example.kbd": TooltipWithKbd,
  "example.provider": TooltipProviderGroup,
}
