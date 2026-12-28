// Authored guidance for Kbd. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function KbdGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Kbd to show keyboard notation in text, menus and tooltips. It describes a key; it is not a button and does not respond to input.</p>
      <p>Show a key combination with KbdGroup. Spell out keys that symbols alone may not convey.</p>
    </div>
  )
}
