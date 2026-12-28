// Authored guidance for Popover. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function PopoverGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Popover for small, interactive content tied to a trigger, such as quick settings or a short form. For anything that needs full attention, use a dialog instead.</p>
      <p>Give the popover a title when its purpose is not obvious from the trigger; PopoverTitle labels it for assistive technologies.</p>
    </div>
  )
}
