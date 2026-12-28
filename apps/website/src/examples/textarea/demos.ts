// Executable demos of the textarea examples, keyed by the contract's example ids. Loaded only by the
// textarea documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import TextareaBasic from "./basic"
import TextareaDisabled from "./disabled"
import TextareaInvalid from "./invalid"
import TextareaWithLabel from "./with-label"

export const demos: Record<string, ComponentType> = {
  "example.basic": TextareaBasic,
  "example.disabled": TextareaDisabled,
  "example.invalid": TextareaInvalid,
  "example.with-label": TextareaWithLabel,
}
