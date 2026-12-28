// Authored guidance for Combobox. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function ComboboxGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Combobox when people choose from a list that is long enough to benefit from typing to narrow it down, such as countries, time zones or labels. For a short list, prefer Select; for running actions rather than choosing a value, prefer a command menu.</p>
      <p>Always give the input a visible label, and write an empty message that says what to do next. The suggestions come from your data: filtering and asynchronous loading stay in your application when the built-in filtering does not fit.</p>
    </div>
  )
}
