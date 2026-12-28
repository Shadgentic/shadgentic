// Authored guidance for Hover Card. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function HoverCardGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Hover Card to preview what a link leads to, such as a profile or an article summary. The link must work on its own: the card is a convenience for pointer and keyboard users, and touch users may not see it.</p>
      <p>Keep the card read-only and short; put actions on the linked page.</p>
    </div>
  )
}
