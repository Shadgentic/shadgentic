// Executable demos of the command examples, keyed by the contract's example ids. Loaded only by the
// command documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import CommandBasic from "./basic"
import CommandDialogExample from "./dialog"
import CommandDisabledItem from "./disabled-item"
import CommandEmptyResults from "./empty"
import CommandGroups from "./groups"

export const demos: Record<string, ComponentType> = {
  "example.basic": CommandBasic,
  "example.groups": CommandGroups,
  "example.empty": CommandEmptyResults,
  "example.disabled-item": CommandDisabledItem,
  "example.dialog": CommandDialogExample,
}
