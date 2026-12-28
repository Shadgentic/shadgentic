// Authored guidance for Alert. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function AlertGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Alert for a message that needs attention now. It is announced as an alert, so keep it for important, time-sensitive information; for static notes, use plain text or a card.</p>
      <p>The destructive variant changes colors only. State the problem in the title or description too, and hide a decorative icon from assistive technology.</p>
    </div>
  )
}
