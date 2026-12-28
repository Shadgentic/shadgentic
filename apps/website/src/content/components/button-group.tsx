// Authored guidance for Button Group. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function ButtonGroupGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Button Group to join related actions. It groups only: for options that stay selected, use Toggle Group.</p>
      <p>Name the group when its purpose is not clear from its buttons.</p>
    </div>
  )
}
