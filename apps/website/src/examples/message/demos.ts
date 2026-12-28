// Executable demos of the message examples, keyed by the contract's example ids. Loaded only by the
// message documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import MessageAligned from "./aligned"
import MessageBasic from "./basic"
import MessageGhost from "./ghost"
import MessageGroupExample from "./group"
import MessageHeaderFooter from "./header-footer"

export const demos: Record<string, ComponentType> = {
  "example.basic": MessageBasic,
  "example.aligned": MessageAligned,
  "example.header-footer": MessageHeaderFooter,
  "example.group": MessageGroupExample,
  "example.ghost": MessageGhost,
}
