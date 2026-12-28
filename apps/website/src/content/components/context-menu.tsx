// Authored guidance for Context Menu. Explanations and recommendations only: specification facts come
// from the contract through the documentation dataset and are never restated here.

export default function ContextMenuGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Context Menu for shortcuts to actions on an area or an item, opened with a secondary click or a long press.</p>
      <p>A context menu is hard to discover: offer the same actions through a visible control as well, and keep its items to the actions that apply to what was clicked.</p>
    </div>
  )
}
