// Authored guidance for Textarea. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function TextareaGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Textarea for text that may span several lines. It grows with its content; set rows or a height only when the layout needs it.</p>
      <p>Pair it with a visible label and describe errors next to it.</p>
    </div>
  )
}
