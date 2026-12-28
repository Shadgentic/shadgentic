import { Calendar } from "@/components/ui/calendar"
import { fixed } from "./dates"

export default function CalendarWeekNumber() {
  return <Calendar {...fixed} mode="single" showWeekNumber className="rounded-lg border" />
}
