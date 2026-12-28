// Authored guidance for the Reasoning pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function ReasoningGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Reasoning to show the text a model produced while thinking, behind a line that says whether it is still thinking. Open it while the model reasons and collapse it when the answer arrives, so the answer stays the focus.</p>
      <p>Show how long the model thought in the description once it is done. The reasoning text is untrusted model output: render it as text, or with a renderer that never executes markup.</p>
    </div>
  )
}
