// Executable demos of the input-group examples, keyed by the contract's example ids. Loaded only by the
// input-group documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import InputGroupBasic from "./basic"
import InputGroupButtonExample from "./button"
import InputGroupIcon from "./icon"
import InputGroupInvalid from "./invalid"
import InputGroupTextareaExample from "./textarea"

export const demos: Record<string, ComponentType> = {
  "example.basic": InputGroupBasic,
  "example.icon": InputGroupIcon,
  "example.button": InputGroupButtonExample,
  "example.textarea": InputGroupTextareaExample,
  "example.invalid": InputGroupInvalid,
}
