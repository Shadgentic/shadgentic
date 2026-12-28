// Authored guidance for Card. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function CardGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Card to group related content and actions in one surface. Every part is optional: compose only the header, content and footer you need.</p>
      <p>Card adds no heading semantics. When the title is a heading of the page outline, render a heading inside it.</p>
    </div>
  )
}
