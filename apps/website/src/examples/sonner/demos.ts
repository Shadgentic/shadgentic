// Executable demos of the sonner examples, keyed by the contract's example ids. Loaded only by the
// sonner documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import SonnerAction from "./action"
import SonnerBasic from "./basic"
import SonnerDescription from "./description"
import SonnerPromise from "./promise"
import SonnerTypes from "./types"

export const demos: Record<string, ComponentType> = {
  "example.basic": SonnerBasic,
  "example.types": SonnerTypes,
  "example.description": SonnerDescription,
  "example.action": SonnerAction,
  "example.promise": SonnerPromise,
}
