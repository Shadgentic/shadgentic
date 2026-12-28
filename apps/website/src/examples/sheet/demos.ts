// Executable demos of the sheet examples, keyed by the contract's example ids. Loaded only by the
// sheet documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import SheetBasic from "./basic"
import SheetForm from "./form"
import SheetSide from "./side"
import SheetWithoutCloseButton from "./no-close"

export const demos: Record<string, ComponentType> = {
  "example.basic": SheetBasic,
  "example.side": SheetSide,
  "example.no-close": SheetWithoutCloseButton,
  "example.form": SheetForm,
}
