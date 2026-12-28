// Executable demos of the button-group examples, keyed by the contract's example ids. Loaded only by the
// button-group documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ButtonGroupBasic from "./basic"
import ButtonGroupNested from "./nested"
import ButtonGroupVertical from "./vertical"
import ButtonGroupWithText from "./with-text"

export const demos: Record<string, ComponentType> = {
  "example.basic": ButtonGroupBasic,
  "example.vertical": ButtonGroupVertical,
  "example.with-text": ButtonGroupWithText,
  "example.nested": ButtonGroupNested,
}
