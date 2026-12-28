// Executable demos of the avatar examples, keyed by the contract's example ids. Loaded only by the
// avatar documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import AvatarBasic from "./basic"
import AvatarFallbackExample from "./fallback"
import AvatarGroupExample from "./group"
import AvatarWithBadge from "./badge"

export const demos: Record<string, ComponentType> = {
  "example.basic": AvatarBasic,
  "example.fallback": AvatarFallbackExample,
  "example.badge": AvatarWithBadge,
  "example.group": AvatarGroupExample,
}
