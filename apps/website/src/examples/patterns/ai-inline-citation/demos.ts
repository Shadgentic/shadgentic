// Executable demos of the inline citation pattern examples. Loaded only by its documentation route;
// titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import InlineCitationBasic from "./basic"

export const demos: Record<string, ComponentType> = {
  "example.basic": InlineCitationBasic,
}
