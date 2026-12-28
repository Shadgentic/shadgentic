// Authored guidance for Radio Group. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function RadioGroupGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Radio Group when exactly one option of a small set is chosen and all options should be visible. Label the group and every item.</p>
      <p>Arrow keys move the selection within the group; Tab moves to the next control.</p>
    </div>
  )
}
