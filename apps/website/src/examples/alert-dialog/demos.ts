// Executable demos of the alert-dialog examples, keyed by the contract's example ids. Loaded only by the
// alert-dialog documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import AlertDialogBasic from "./basic"
import AlertDialogDestructive from "./destructive"
import AlertDialogSmall from "./small"
import AlertDialogWithMedia from "./media"

export const demos: Record<string, ComponentType> = {
  "example.basic": AlertDialogBasic,
  "example.destructive": AlertDialogDestructive,
  "example.media": AlertDialogWithMedia,
  "example.small": AlertDialogSmall,
}
