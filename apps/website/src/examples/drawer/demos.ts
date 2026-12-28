// Executable demos of the drawer examples, keyed by the contract's example ids. Loaded only by the
// drawer documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import DrawerBasic from "./basic"
import DrawerDirection from "./direction"
import DrawerNonModal from "./non-modal"
import DrawerSnapPoints from "./snap-points"
import DrawerWithHandle from "./handle"

export const demos: Record<string, ComponentType> = {
  "example.basic": DrawerBasic,
  "example.direction": DrawerDirection,
  "example.handle": DrawerWithHandle,
  "example.snap-points": DrawerSnapPoints,
  "example.non-modal": DrawerNonModal,
}
