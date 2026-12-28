// Authored guidance for Marker. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function MarkerGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Marker for a line between messages: a status, a note about what happened, or a labelled separator such as a date. Keep the text short; the icon is decorative, so the text must carry the meaning.</p>
      <p>When a marker reports progress, announce changes from the conversation, not by making every marker a live region, and keep any animated text effect respectful of reduced motion.</p>
    </div>
  )
}
