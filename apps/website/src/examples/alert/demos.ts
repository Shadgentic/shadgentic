// Executable demos of the alert examples, keyed by the contract's example ids. Loaded only by the
// alert documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import AlertBasic from "./basic"
import AlertDestructive from "./destructive"
import AlertWithAction from "./with-action"

export const demos: Record<string, ComponentType> = {
  "example.basic": AlertBasic,
  "example.destructive": AlertDestructive,
  "example.with-action": AlertWithAction,
}
