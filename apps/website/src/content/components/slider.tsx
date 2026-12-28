// Authored guidance for Slider. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function SliderGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Slider to pick a value or a range where an approximate position is enough. Pass an array: one value gives one thumb, two values a range.</p>
      <p>Name every slider, and show the value in text when the exact number matters.</p>
    </div>
  )
}
