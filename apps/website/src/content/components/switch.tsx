// Authored guidance for Switch. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function SwitchGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Switch for a setting that takes effect immediately. For a choice submitted with a form, prefer Checkbox.</p>
      <p>Give it a label that names the setting, not its state.</p>
    </div>
  )
}
