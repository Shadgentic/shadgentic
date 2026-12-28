// Executable demos of the queue pattern examples. Loaded only by its documentation route;
// titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import QueueBasic from "./basic"

export const demos: Record<string, ComponentType> = {
  "example.basic": QueueBasic,
}
