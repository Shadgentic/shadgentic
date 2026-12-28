// Executable demos of the tool pattern examples. Loaded only by its documentation route;
// titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ToolBasic from "./basic"

export const demos: Record<string, ComponentType> = {
  "example.basic": ToolBasic,
}
