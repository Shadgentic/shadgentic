// Executable demos of the checkpoint pattern examples. Loaded only by its documentation route;
// titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import CheckpointBasic from "./basic"

export const demos: Record<string, ComponentType> = {
  "example.basic": CheckpointBasic,
}
