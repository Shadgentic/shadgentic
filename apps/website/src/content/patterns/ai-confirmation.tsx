// Authored guidance for the Confirmation pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function ConfirmationGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Confirmation to ask before an agent takes an action that changes something, such as running a command or writing files. Say exactly what will run in the title, and what it affects in the description.</p>
      <p>Nothing runs until the person approves. Treat the action text as untrusted model output: show it as text, and never let a denied or unanswered request run.</p>
    </div>
  )
}
