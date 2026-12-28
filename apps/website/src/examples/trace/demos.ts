// Executable demos of the trace examples, keyed by the contract's example ids. Loaded only by the
// trace documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import TraceBasic from "./basic"
import TraceCollapsibleExample from "./collapsible"
import TraceLinkExample from "./link"
import TraceStatuses from "./statuses"

export const demos: Record<string, ComponentType> = {
  "example.basic": TraceBasic,
  "example.statuses": TraceStatuses,
  "example.collapsible": TraceCollapsibleExample,
  "example.link": TraceLinkExample,
}
