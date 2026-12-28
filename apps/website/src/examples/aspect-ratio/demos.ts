// Executable demos of the aspect-ratio examples, keyed by the contract's example ids. Loaded only by the
// aspect-ratio documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import AspectRatioBasic from "./basic"
import AspectRatioPortrait from "./portrait"
import AspectRatioSquare from "./square"

export const demos: Record<string, ComponentType> = {
  "example.basic": AspectRatioBasic,
  "example.square": AspectRatioSquare,
  "example.portrait": AspectRatioPortrait,
}
