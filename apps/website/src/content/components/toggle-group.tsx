// Authored guidance for Toggle Group. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function ToggleGroupGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Toggle Group for a set of related toggles: single selection for mutually exclusive options, multiple for independent ones.</p>
      <p>Label the group; arrow keys move between its items.</p>
    </div>
  )
}
