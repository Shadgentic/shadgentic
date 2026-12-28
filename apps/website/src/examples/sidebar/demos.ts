// Executable demos of the sidebar examples, keyed by the contract's example ids, each inside the
// documentation containment frame (components/docs/sidebar-frame). Loaded only by the sidebar
// documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import { framed } from "@/components/docs/sidebar-frame"

import SidebarControlled from "./controlled"
import SidebarDemo from "./demo"
import SidebarFooterExample from "./footer"
import SidebarGroupExample from "./group"
import SidebarGroupCollapsible from "./group-collapsible"
import SidebarHeaderExample from "./header"
import SidebarMenuExample from "./menu"
import SidebarMenuActionExample from "./menu-action"
import SidebarMenuBadgeExample from "./menu-badge"
import SidebarMenuCollapsible from "./menu-collapsible"
import SidebarMenuSubExample from "./menu-sub"
import SidebarRscAtRequest from "./rsc-at-request"

export const demos: Record<string, ComponentType> = {
  "example.demo": framed(SidebarDemo),
  "example.controlled": framed(SidebarControlled),
  "example.header": framed(SidebarHeaderExample),
  "example.footer": framed(SidebarFooterExample),
  "example.group": framed(SidebarGroupExample),
  "example.group-collapsible": framed(SidebarGroupCollapsible),
  "example.menu": framed(SidebarMenuExample),
  "example.menu-action": framed(SidebarMenuActionExample),
  "example.menu-badge": framed(SidebarMenuBadgeExample),
  "example.menu-collapsible": framed(SidebarMenuCollapsible),
  "example.menu-sub": framed(SidebarMenuSubExample),
  "example.rsc": framed(SidebarRscAtRequest),
}
