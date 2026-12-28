// Executable demos of the attachment examples, keyed by the contract's example ids. Loaded only by
// the attachment documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import AttachmentBasic from "./basic"
import AttachmentGroupExample from "./group"
import AttachmentImage from "./image"
import AttachmentSizes from "./sizes"
import AttachmentStates from "./states"
import AttachmentVertical from "./vertical"

export const demos: Record<string, ComponentType> = {
  "example.basic": AttachmentBasic,
  "example.states": AttachmentStates,
  "example.sizes": AttachmentSizes,
  "example.vertical": AttachmentVertical,
  "example.image": AttachmentImage,
  "example.group": AttachmentGroupExample,
}
