// Executable demos of the scroll-area examples, keyed by the contract's example ids. Loaded only by the
// scroll-area documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ScrollAreaBoth from "./both"
import ScrollAreaHorizontal from "./horizontal"
import ScrollAreaVertical from "./vertical"

export const demos: Record<string, ComponentType> = {
  "example.vertical": ScrollAreaVertical,
  "example.horizontal": ScrollAreaHorizontal,
  "example.both": ScrollAreaBoth,
}
