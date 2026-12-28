// Authored guidance for Badge. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function BadgeGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Keep badge text short. Use badges for status and categories, not for actions; use a button for actions.</p>
      <p>Do not rely on the variant color alone: the text should state the status.</p>
      <p>When a badge links somewhere, render it as an anchor so it gets link semantics and keyboard focus.</p>
    </div>
  )
}
