// Executable demos of the message scroller examples, keyed by the contract's example ids. Loaded only
// by the message scroller documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import MessageScrollerGroupChat from "./group-chat"
import MessageScrollerOpeningPosition from "./opening-position"
import MessageScrollerState from "./state"

export const demos: Record<string, ComponentType> = {
  "example.group-chat": MessageScrollerGroupChat,
  "example.opening-position": MessageScrollerOpeningPosition,
  "example.state": MessageScrollerState,
}
