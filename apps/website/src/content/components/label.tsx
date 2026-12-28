// Authored guidance for Label. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function LabelGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>
        Give every form control a visible label and associate them, with
        <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">htmlFor</code>
        matching the control&apos;s id or by nesting the control.
      </p>
      <p>Disable the control, not the label: the label follows a disabled field group or a disabled control placed before it.</p>
    </div>
  )
}
