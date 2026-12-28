// Authored guidance for Toggle. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function ToggleGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Toggle for an option that stays on or off, such as bold text. For a one-off action, use Button.</p>
      <p>Keep the label the same in both states; an icon-only toggle needs an aria-label.</p>
    </div>
  )
}
