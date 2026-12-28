// Authored guidance for Spinner. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function SpinnerGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use a spinner for short, indeterminate waits. For a known duration or long tasks, show progress instead.</p>
      <p>The spinner announces itself as a status. Give it a more specific name when several things load at once, and size it with a class: there is no size prop.</p>
    </div>
  )
}
