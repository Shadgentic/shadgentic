// Executable demos of the spinner examples, keyed by the contract's example ids. Loaded only by the
// spinner documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import SpinnerBasic from "./basic"
import SpinnerInButton from "./in-button"
import SpinnerSizes from "./sizes"

export const demos: Record<string, ComponentType> = {
  "example.basic": SpinnerBasic,
  "example.in-button": SpinnerInButton,
  "example.sizes": SpinnerSizes,
}
