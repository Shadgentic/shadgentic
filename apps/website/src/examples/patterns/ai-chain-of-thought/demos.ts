// Executable demos of the chain-of-thought pattern examples. Loaded only by its documentation route;
// titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ChainOfThoughtBasic from "./basic"

export const demos: Record<string, ComponentType> = {
  "example.basic": ChainOfThoughtBasic,
}
