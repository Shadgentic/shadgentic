// Executable demos of the accordion examples, keyed by the contract's example ids. Loaded only by the
// accordion documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import AccordionBasic from "./basic"
import AccordionControlled from "./controlled"
import AccordionDefaultOpen from "./default-open"
import AccordionDisabled from "./disabled"
import AccordionMultiple from "./multiple"

export const demos: Record<string, ComponentType> = {
  "example.basic": AccordionBasic,
  "example.multiple": AccordionMultiple,
  "example.default-open": AccordionDefaultOpen,
  "example.disabled": AccordionDisabled,
  "example.controlled": AccordionControlled,
}
