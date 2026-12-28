// Executable demos of the context pattern examples. Loaded only by its documentation route;
// titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ContextBasic from "./basic"
import ContextDetails from "./details"

export const demos: Record<string, ComponentType> = {
  "example.basic": ContextBasic,
  "example.details": ContextDetails,
}
