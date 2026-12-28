// Executable demos of the hover-card examples, keyed by the contract's example ids. Loaded only by the
// hover-card documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import HoverCardBasic from "./basic"
import HoverCardSide from "./side"

export const demos: Record<string, ComponentType> = {
  "example.basic": HoverCardBasic,
  "example.side": HoverCardSide,
}
