// Executable demos of the date picker pattern examples. Loaded only by its documentation route;
// titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import DatePickerBasic from "./basic"
import DatePickerContent from "./content"
import DatePickerRange from "./range"

export const demos: Record<string, ComponentType> = {
  "example.basic": DatePickerBasic,
  "example.range": DatePickerRange,
  "example.content": DatePickerContent,
}
