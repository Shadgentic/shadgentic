import { Calendar } from "@/components/ui/calendar"
import { day, fixed } from "./dates"

export default function CalendarTwoMonths() {
  return <Calendar {...fixed} mode="range" numberOfMonths={2} selected={{ from: day(1, 25), to: day(2, 4) }} className="rounded-lg border" />
}
