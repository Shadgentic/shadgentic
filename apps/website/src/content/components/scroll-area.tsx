// Authored guidance for Scroll Area. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function ScrollAreaGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Scroll Area for a fixed-size region whose content may overflow, such as a list in a sidebar or a long panel.</p>
      <p>Give the area its size. Native scrolling with the wheel, touch and keyboard stays available; the custom scrollbars appear when the content overflows.</p>
    </div>
  )
}
