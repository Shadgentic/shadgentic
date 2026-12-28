// Executable demos of the pagination examples, keyed by the contract's example ids. Loaded only by the
// pagination documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import PaginationBasic from "./basic"
import PaginationLabels from "./labels"
import PaginationSizes from "./sizes"
import PaginationWithEllipsis from "./ellipsis"

export const demos: Record<string, ComponentType> = {
  "example.basic": PaginationBasic,
  "example.ellipsis": PaginationWithEllipsis,
  "example.labels": PaginationLabels,
  "example.sizes": PaginationSizes,
}
