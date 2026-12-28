// Executable demos of the data table pattern examples. Loaded only by its documentation route, so
// TanStack Table reaches no other route's client bundle (OI-006); titles, descriptions and files stay in
// ../index.ts.

import type { ComponentType } from "react"

import DataTableBasic from "./basic"
import DataTableFilter from "./filter"
import DataTableTasks from "./tasks"

export const demos: Record<string, ComponentType> = {
  "example.basic": DataTableBasic,
  "example.tasks": DataTableTasks,
  "example.filter": DataTableFilter,
}
