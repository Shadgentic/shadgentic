"use client"

import { useState } from "react"
import type { DateRange } from "react-day-picker"

import { Calendar } from "@/components/ui/calendar"
import { day, fixed } from "./dates"

export default function CalendarRange() {
  const [range, setRange] = useState<DateRange | undefined>({ from: day(1, 10), to: day(1, 13) })
  return <Calendar {...fixed} mode="range" selected={range} onSelect={setRange} className="rounded-lg border" />
}
