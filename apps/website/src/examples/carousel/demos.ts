// Executable demos of the carousel examples, keyed by the contract's example ids. Loaded only by the
// carousel documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import CarouselBasic from "./basic"
import CarouselSizes from "./sizes"
import CarouselSpacing from "./spacing"
import CarouselVertical from "./vertical"
import CarouselWithApi from "./api"

export const demos: Record<string, ComponentType> = {
  "example.basic": CarouselBasic,
  "example.sizes": CarouselSizes,
  "example.spacing": CarouselSpacing,
  "example.vertical": CarouselVertical,
  "example.api": CarouselWithApi,
}
