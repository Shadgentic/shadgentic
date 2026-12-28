// Authored guidance for Native Select. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function NativeSelectGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Native Select for a simple choice that should behave like the platform select, including on mobile. For custom option rendering, use Select.</p>
      <p>Label it; the browser draws the option list, so its appearance differs across platforms.</p>
    </div>
  )
}
