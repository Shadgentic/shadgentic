// Authored guidance for Input. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function InputGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Input for a single line of text. Always pair it with a visible label; a placeholder is a hint, not a label.</p>
      <p>Mark an invalid value with aria-invalid and describe the error next to the field.</p>
    </div>
  )
}
