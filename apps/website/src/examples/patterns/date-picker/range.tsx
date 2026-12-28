"use client"

import * as React from "react"
import { CalendarIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

// Local fixtures: the selected range and its formatting are the consumer's. Dates are fixed so the
// rendered markup is deterministic. The range has Calendar's range shape.
type DateRange = { from: Date | undefined; to?: Date | undefined }
const initial: DateRange = { from: new Date(2026, 10, 18), to: new Date(2026, 10, 25) }
const format = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" })

export default function DatePickerRange() {
  const [range, setRange] = React.useState<DateRange | undefined>(initial)

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" data-empty={!range?.from} className="w-75 justify-start font-normal data-[empty=true]:text-muted-foreground" />}>
        <CalendarIcon />
        {range?.from ? (range.to ? format.formatRange(range.from, range.to) : format.format(range.from)) : <span>Pick a date range</span>}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="range" selected={range} onSelect={setRange} defaultMonth={range?.from ?? initial.from} numberOfMonths={2} />
      </PopoverContent>
    </Popover>
  )
}
