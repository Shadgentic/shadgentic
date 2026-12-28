// Authored guidance for Empty. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function EmptyGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Empty when a view has nothing to show yet. Say what is missing and offer the next step, such as creating the first item.</p>
      <p>Empty is not announced. When it replaces content after a user action, announce the change from the application if needed.</p>
    </div>
  )
}
