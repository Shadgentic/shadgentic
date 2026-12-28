// Authored guidance for Drawer. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function DrawerGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Drawer for mobile-first panels that slide from an edge and can be swiped away, such as quick actions or details. Snap points let it rest at partial heights.</p>
      <p>Swiping is never the only way out: keep a visible close or cancel control, and remember that a non-modal drawer has no backdrop.</p>
    </div>
  )
}
