// Executable demos of the native-select examples, keyed by the contract's example ids. Loaded only by the
// native-select documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import NativeSelectBasic from "./basic"
import NativeSelectDisabled from "./disabled"
import NativeSelectGroups from "./groups"
import NativeSelectInvalid from "./invalid"
import NativeSelectSizes from "./sizes"

export const demos: Record<string, ComponentType> = {
  "example.basic": NativeSelectBasic,
  "example.groups": NativeSelectGroups,
  "example.sizes": NativeSelectSizes,
  "example.disabled": NativeSelectDisabled,
  "example.invalid": NativeSelectInvalid,
}
