"use client"

import { useState } from "react"

import { Calendar } from "@/components/ui/calendar"
import { day, fixed } from "./dates"

export default function CalendarMultiple() {
  const [dates, setDates] = useState<Date[] | undefined>([day(1, 4), day(1, 11), day(1, 18)])
  return <Calendar {...fixed} mode="multiple" selected={dates} onSelect={setDates} className="rounded-lg border" />
}
