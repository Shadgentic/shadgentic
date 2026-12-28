// Executable demos of the button examples, keyed by the contract's example ids. Loaded only by the
// button documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ButtonBasic from "./basic"
import ButtonIconOnly from "./icon-only"
import ButtonRenderAsLink from "./render-as-link"
import ButtonSizes from "./sizes"
import ButtonVariants from "./variants"
import ButtonWithIcon from "./with-icon"

export const demos: Record<string, ComponentType> = {
  "example.basic": ButtonBasic,
  "example.variants": ButtonVariants,
  "example.sizes": ButtonSizes,
  "example.with-icon": ButtonWithIcon,
  "example.icon-only": ButtonIconOnly,
  "example.render-as-link": ButtonRenderAsLink,
}
