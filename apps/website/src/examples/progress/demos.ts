// Executable demos of the progress examples, keyed by the contract's example ids. Loaded only by the
// progress documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ProgressBasic from "./basic"
import ProgressIndeterminate from "./indeterminate"
import ProgressWithLabel from "./with-label"

export const demos: Record<string, ComponentType> = {
  "example.basic": ProgressBasic,
  "example.with-label": ProgressWithLabel,
  "example.indeterminate": ProgressIndeterminate,
}
