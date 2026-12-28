// Executable demos of the table examples, keyed by the contract's example ids. Loaded only by the
// table documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import TableBasic from "./basic"
import TableSelectedRow from "./selected"
import TableWithCaption from "./caption"
import TableWithFooter from "./footer"

export const demos: Record<string, ComponentType> = {
  "example.basic": TableBasic,
  "example.footer": TableWithFooter,
  "example.selected": TableSelectedRow,
  "example.caption": TableWithCaption,
}
