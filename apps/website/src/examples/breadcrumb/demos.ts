// Executable demos of the breadcrumb examples, keyed by the contract's example ids. Loaded only by the
// breadcrumb documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import BreadcrumbBasic from "./basic"
import BreadcrumbCustomSeparator from "./custom-separator"
import BreadcrumbRouterLink from "./router-link"
import BreadcrumbWithEllipsis from "./ellipsis"

export const demos: Record<string, ComponentType> = {
  "example.basic": BreadcrumbBasic,
  "example.ellipsis": BreadcrumbWithEllipsis,
  "example.custom-separator": BreadcrumbCustomSeparator,
  "example.router-link": BreadcrumbRouterLink,
}
