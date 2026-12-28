// Executable demos of the empty examples, keyed by the contract's example ids. Loaded only by the
// empty documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import EmptyBasic from "./basic"
import EmptyOutline from "./outline"
import EmptyWithActions from "./with-actions"

export const demos: Record<string, ComponentType> = {
  "example.basic": EmptyBasic,
  "example.with-actions": EmptyWithActions,
  "example.outline": EmptyOutline,
}
