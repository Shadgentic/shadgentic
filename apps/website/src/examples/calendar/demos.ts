// Executable demos of the calendar examples, keyed by the contract's example ids. Loaded only by the
// calendar documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import CalendarDisabledDays from "./disabled-days"
import CalendarDropdown from "./dropdown"
import CalendarMultiple from "./multiple"
import CalendarRange from "./range"
import CalendarSingle from "./single"
import CalendarTwoMonths from "./two-months"
import CalendarWeekNumber from "./week-number"

export const demos: Record<string, ComponentType> = {
  "example.single": CalendarSingle,
  "example.range": CalendarRange,
  "example.multiple": CalendarMultiple,
  "example.dropdown": CalendarDropdown,
  "example.week-number": CalendarWeekNumber,
  "example.two-months": CalendarTwoMonths,
  "example.disabled-days": CalendarDisabledDays,
}
