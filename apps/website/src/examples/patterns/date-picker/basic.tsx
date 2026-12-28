"use client"

import * as React from "react"
import { ChevronDownIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

// Local fixtures: the selected date and its formatting are the consumer's. Dates are fixed so the
// rendered markup is deterministic.
const initial = new Date(2026, 10, 18)
const format = new Intl.DateTimeFormat("en-US", { dateStyle: "long" })

export default function DatePickerBasic() {
  const [date, setDate] = React.useState<Date | undefined>(initial)

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" data-empty={!date} className="w-53 justify-between font-normal data-[empty=true]:text-muted-foreground" />}>
        {date ? format.format(date) : <span>Pick a date</span>}
        <ChevronDownIcon />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={date} onSelect={setDate} defaultMonth={date ?? initial} />
      </PopoverContent>
    </Popover>
  )
}
