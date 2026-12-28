import { Calendar } from "@/components/ui/calendar"

// The popover's content on its own: a closed popover renders no content in server markup. Local
// fixtures: the selected date and today are fixed so the rendered markup is deterministic.
const selected = new Date(2026, 10, 18)

export default function DatePickerContent() {
  return <Calendar mode="single" selected={selected} defaultMonth={selected} today={selected} className="rounded-lg border" />
}
