// Executable demos of the item examples, keyed by the contract's example ids. Loaded only by the
// item documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ItemBasic from "./basic"
import ItemGroupExample from "./group"
import ItemLink from "./link"
import ItemOutline from "./outline"
import ItemWithImage from "./with-image"

export const demos: Record<string, ComponentType> = {
  "example.basic": ItemBasic,
  "example.outline": ItemOutline,
  "example.with-image": ItemWithImage,
  "example.group": ItemGroupExample,
  "example.link": ItemLink,
}
