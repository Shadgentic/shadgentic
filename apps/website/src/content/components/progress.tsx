// Authored guidance for Progress. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function ProgressGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Progress to show how much of a task is done. Label it, and announce completion from the application when it matters.</p>
      <p>Pass null while the amount is unknown; the bar then reports an indeterminate state.</p>
    </div>
  )
}
