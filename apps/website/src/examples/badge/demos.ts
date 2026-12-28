// Executable demos of the badge examples, keyed by the contract's example ids. Loaded only by the
// badge documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import BadgeBasic from "./basic"
import BadgeRenderAsLink from "./render-as-link"
import BadgeVariants from "./variants"
import BadgeWithIcon from "./with-icon"

export const demos: Record<string, ComponentType> = {
  "example.basic": BadgeBasic,
  "example.variants": BadgeVariants,
  "example.with-icon": BadgeWithIcon,
  "example.render-as-link": BadgeRenderAsLink,
}
