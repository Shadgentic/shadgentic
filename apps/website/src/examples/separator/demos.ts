// Executable demos of the separator examples, keyed by the contract's example ids. Loaded only by the
// separator documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import SeparatorBasic from "./basic"
import SeparatorVertical from "./vertical"

export const demos: Record<string, ComponentType> = {
  "example.basic": SeparatorBasic,
  "example.vertical": SeparatorVertical,
}
