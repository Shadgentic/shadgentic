import { Calendar } from "@/components/ui/calendar"
import { day, fixed } from "./dates"

export default function CalendarDisabledDays() {
  // Weekends and dates before the 9th cannot be selected (consumer rules, as matchers).
  return <Calendar {...fixed} mode="single" disabled={[{ dayOfWeek: [0, 6] }, { before: day(1, 9) }]} className="rounded-lg border" />
}
