// Executable demos of the slider examples, keyed by the contract's example ids. Loaded only by the
// slider documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import SliderBasic from "./basic"
import SliderDisabled from "./disabled"
import SliderRange from "./range"
import SliderVertical from "./vertical"

export const demos: Record<string, ComponentType> = {
  "example.basic": SliderBasic,
  "example.range": SliderRange,
  "example.vertical": SliderVertical,
  "example.disabled": SliderDisabled,
}
