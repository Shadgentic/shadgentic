// Authored guidance for Separator. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function SeparatorGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use a separator between groups of related content, not between every item; spacing alone often separates well enough.</p>
      <p>
        The separator is announced to assistive technology. When it is purely visual, consider spacing or a border on the surrounding layout instead.
      </p>
    </div>
  )
}
