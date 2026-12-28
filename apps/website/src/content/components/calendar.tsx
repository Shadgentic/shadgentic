// Authored guidance for Calendar. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function CalendarGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Calendar to pick a date, several dates or a range when seeing the month helps: availability, bookings or schedules. For a known date such as a birthday, a text field is usually faster.</p>
      <p>Calendar renders react-day-picker: pass the selection mode, the selected value and matchers for disabled days. Interpret dates in an explicit time zone and locale when they must agree across users and servers.</p>
      <p>Explain booking rules and unavailable dates in the page as well; a disabled day alone does not say why.</p>
    </div>
  )
}
