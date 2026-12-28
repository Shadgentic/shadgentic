// Executable demos of the field examples, keyed by the contract's example ids. Loaded only by the
// field documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import FieldBasic from "./basic"
import FieldChoiceCard from "./choice-card"
import FieldDescriptionError from "./description-error"
import FieldFieldset from "./fieldset"
import FieldHorizontal from "./horizontal"

export const demos: Record<string, ComponentType> = {
  "example.basic": FieldBasic,
  "example.description-error": FieldDescriptionError,
  "example.horizontal": FieldHorizontal,
  "example.choice-card": FieldChoiceCard,
  "example.fieldset": FieldFieldset,
}
