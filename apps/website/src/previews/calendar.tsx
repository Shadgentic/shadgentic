// Calendar preview adapter: the installed Calendar (react-day-picker) on a fixed month with a
// selected range and a fixed today at noon UTC, the same calendar day in every time zone from UTC-11
// to UTC+11, so the page is deterministic and prerenders (a timeZone prop reads the current time).
// Dates, selection and matchers are consumer data.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Calendar } from "@/components/ui/calendar"

const day = (date: number) => new Date(Date.UTC(2026, 1, date, 12))

export const calendarPreview: PreviewAdapter = {
  component: "calendar",
  anatomy: {
    parts: ["part.root", "part.months", "part.month", "part.nav", "part.button-previous", "part.button-next", "part.month-caption", "part.caption-label", "part.month-grid", "part.weekdays", "part.weekday", "part.week", "part.day", "part.day-button", "part.chevron"],
    render: () => <Calendar mode="range" defaultMonth={day(1)} today={day(12)} selected={{ from: day(10), to: day(13) }} disabled={day(20)} className="rounded-lg border" />,
  },
}
