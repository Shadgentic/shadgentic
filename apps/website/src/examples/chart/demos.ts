// Executable demos of the chart examples, keyed by the contract's example ids. Loaded only by the chart
// documentation route (OI-006). Chart has no upstream example: each of upstream's carries raw colors or
// pixel sizes, which examples must not (docs/discovery/0026); the preview shows the component.

import type { ComponentType } from "react"

export const demos: Record<string, ComponentType> = {}
