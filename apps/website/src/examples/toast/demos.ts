// Executable demos of the toast examples, keyed by the contract's example ids. Loaded only by the
// toast documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import ToastBasic from "./basic"
import ToastPersistent from "./persistent"
import ToastPromise from "./promise"
import ToastTypes from "./types"
import ToastWithAction from "./action"

export const demos: Record<string, ComponentType> = {
  "example.basic": ToastBasic,
  "example.types": ToastTypes,
  "example.action": ToastWithAction,
  "example.persistent": ToastPersistent,
  "example.promise": ToastPromise,
}
