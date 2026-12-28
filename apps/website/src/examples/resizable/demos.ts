// Executable demos of the resizable examples, keyed by the contract's example ids. Loaded only by the
// resizable documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ResizableConstraints from "./constraints"
import ResizableHorizontal from "./horizontal"
import ResizableNested from "./nested"
import ResizableVertical from "./vertical"
import ResizableWithHandle from "./handle"

export const demos: Record<string, ComponentType> = {
  "example.horizontal": ResizableHorizontal,
  "example.vertical": ResizableVertical,
  "example.handle": ResizableWithHandle,
  "example.nested": ResizableNested,
  "example.constraints": ResizableConstraints,
}
