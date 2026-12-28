// Executable demos of the card examples, keyed by the contract's example ids. Loaded only by the
// card documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import CardBasic from "./basic"
import CardSmall from "./small"
import CardWithFooter from "./with-footer"
import CardWithImage from "./with-image"

export const demos: Record<string, ComponentType> = {
  "example.basic": CardBasic,
  "example.with-footer": CardWithFooter,
  "example.with-image": CardWithImage,
  "example.small": CardSmall,
}
