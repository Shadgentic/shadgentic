// Executable demos of the label examples, keyed by the contract's example ids. Loaded only by the
// label documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import LabelBasic from "./basic"
import LabelDisabledField from "./disabled-field"
import LabelWithControl from "./with-control"

export const demos: Record<string, ComponentType> = {
  "example.basic": LabelBasic,
  "example.with-control": LabelWithControl,
  "example.disabled-field": LabelDisabledField,
}
