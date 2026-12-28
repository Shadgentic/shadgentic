// Authored guidance for the Date Picker pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function DatePickerGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Date Picker to let a person choose a date or a date range without leaving the form. Show the chosen value in the trigger, formatted for the person’s locale, and a short placeholder when nothing is chosen.</p>
      <p>The value is yours: keep it in your state, format it with your locale and time zone, and validate it against your own rules, such as a booking window, on the server too. Disable the dates a person cannot choose through Calendar, and give the trigger an accessible label, for example with a Field label.</p>
    </div>
  )
}
