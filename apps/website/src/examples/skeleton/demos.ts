// Executable demos of the skeleton examples, keyed by the contract's example ids. Loaded only by the
// skeleton documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import SkeletonBasic from "./basic"
import SkeletonCard from "./card"

export const demos: Record<string, ComponentType> = {
  "example.basic": SkeletonBasic,
  "example.card": SkeletonCard,
}
