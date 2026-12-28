"use client"

import { useState } from "react"

import { Calendar } from "@/components/ui/calendar"
import { day, fixed } from "./dates"

export default function CalendarSingle() {
  const [selected, setSelected] = useState<Date | undefined>(day(1, 12))
  return <Calendar {...fixed} mode="single" selected={selected} onSelect={setSelected} className="rounded-lg border" />
}
