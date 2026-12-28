// Authored guidance for Aspect Ratio. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function AspectRatioGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Aspect Ratio to keep media at a fixed proportion while its width follows the layout. Any positive ratio works; common ones are 16 / 9, 4 / 3 and 1 / 1.</p>
      <p>The container has no styling or semantics of its own: give the content its fit, radius and text alternative.</p>
    </div>
  )
}
