// Executable demos of the bubble examples, keyed by the contract's example ids. Loaded only by the
// bubble documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import BubbleAligned from "./aligned"
import BubbleBasic from "./basic"
import BubbleGroupExample from "./group"
import BubbleWithReactions from "./reactions"
import BubbleVariants from "./variants"

export const demos: Record<string, ComponentType> = {
  "example.basic": BubbleBasic,
  "example.variants": BubbleVariants,
  "example.aligned": BubbleAligned,
  "example.reactions": BubbleWithReactions,
  "example.group": BubbleGroupExample,
}
