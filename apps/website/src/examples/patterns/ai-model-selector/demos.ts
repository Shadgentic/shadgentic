// Executable demos of the model selector pattern examples. Loaded only by its documentation route;
// titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ModelSelectorBasic from "./basic"

export const demos: Record<string, ComponentType> = {
  "example.basic": ModelSelectorBasic,
}
