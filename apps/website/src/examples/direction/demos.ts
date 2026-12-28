// Executable demos of the direction examples, keyed by the contract's example ids. Loaded only by the
// direction documentation route (OI-006); titles, descriptions and files stay in ../index.ts.
// Upstream has no Direction example of its own (its right-to-left examples import a separate
// right-to-left style build), so these follow upstream's documented usage (docs/discovery/0031).

import type { ComponentType } from "react"

import DirectionBasic from "./basic"
import DirectionNested from "./nested"
import DirectionUseDirection from "./use-direction"

export const demos: Record<string, ComponentType> = {
  "example.basic": DirectionBasic,
  "example.nested": DirectionNested,
  "example.use-direction": DirectionUseDirection,
}
