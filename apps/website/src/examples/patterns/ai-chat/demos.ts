// Executable demos of the chat pattern examples. Loaded only by its documentation route;
// titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ChatBasic from "./basic"
import ChatEmpty from "./empty"

export const demos: Record<string, ComponentType> = {
  "example.basic": ChatBasic,
  "example.empty": ChatEmpty,
}
