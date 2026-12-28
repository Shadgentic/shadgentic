// Executable demos of the navigation-menu examples, keyed by the contract's example ids. Loaded only by the
// navigation-menu documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import NavigationMenuBasic from "./basic"
import NavigationMenuDisabled from "./disabled"
import NavigationMenuIcons from "./icons"
import NavigationMenuLinks from "./links"
import NavigationMenuTriggerStyleLink from "./trigger-style-link"

export const demos: Record<string, ComponentType> = {
  "example.basic": NavigationMenuBasic,
  "example.links": NavigationMenuLinks,
  "example.icons": NavigationMenuIcons,
  "example.trigger-style-link": NavigationMenuTriggerStyleLink,
  "example.disabled": NavigationMenuDisabled,
}
