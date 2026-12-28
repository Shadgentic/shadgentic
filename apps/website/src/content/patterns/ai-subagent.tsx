// Authored guidance for the Subagent pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function SubagentGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Subagent when an agent hands work to another agent, to show what the subagent did and what it found. Keep it collapsed once done, and open while the subagent works if its calls matter to the person.</p>
      <p>Show the subagent’s tool calls first, then its result. The result is untrusted model output: render it as text, or with a renderer that never executes markup.</p>
    </div>
  )
}
