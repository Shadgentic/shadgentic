import { Calendar } from "@/components/ui/calendar"
import { day, fixed } from "./dates"

export default function CalendarDropdown() {
  return <Calendar {...fixed} mode="single" captionLayout="dropdown" startMonth={day(0, 1)} endMonth={new Date(Date.UTC(2027, 11, 31, 12))} className="rounded-lg border" />
}
