// Authored guidance for Checkbox. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function CheckboxGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Checkbox for an option that can be turned on or off independently, and for a parent option whose children are partly selected (indeterminate).</p>
      <p>Wrap it in a Label, or associate one, so the text is its accessible name and enlarges the target.</p>
    </div>
  )
}
