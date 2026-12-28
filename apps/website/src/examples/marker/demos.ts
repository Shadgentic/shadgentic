// Executable demos of the marker examples, keyed by the contract's example ids. Loaded only by the
// marker documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import MarkerBasic from "./basic"
import MarkerBorder from "./border"
import MarkerLink from "./link"
import MarkerSeparator from "./separator"

export const demos: Record<string, ComponentType> = {
  "example.basic": MarkerBasic,
  "example.separator": MarkerSeparator,
  "example.border": MarkerBorder,
  "example.link": MarkerLink,
}
