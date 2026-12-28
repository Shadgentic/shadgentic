// Executable demos of the input examples, keyed by the contract's example ids. Loaded only by the
// input documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import InputBasic from "./basic"
import InputDisabled from "./disabled"
import InputFile from "./file"
import InputInvalid from "./invalid"

export const demos: Record<string, ComponentType> = {
  "example.basic": InputBasic,
  "example.disabled": InputDisabled,
  "example.invalid": InputInvalid,
  "example.file": InputFile,
}
