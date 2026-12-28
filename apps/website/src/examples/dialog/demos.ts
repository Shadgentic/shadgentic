// Executable demos of the dialog examples, keyed by the contract's example ids. Loaded only by the
// dialog documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import DialogBasic from "./basic"
import DialogNonModal from "./non-modal"
import DialogScrollable from "./scrollable"
import DialogWithFooter from "./footer"
import DialogWithoutCloseButton from "./no-close"

export const demos: Record<string, ComponentType> = {
  "example.basic": DialogBasic,
  "example.footer": DialogWithFooter,
  "example.no-close": DialogWithoutCloseButton,
  "example.scrollable": DialogScrollable,
  "example.non-modal": DialogNonModal,
}
