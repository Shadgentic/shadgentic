// Authored guidance for the Tool pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function ToolGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Tool for each tool call an agent makes, as one line. Say what the call did, show its output when it has any, and report failures and denials in the line itself.</p>
      <p>A call waiting for the person’s approval is not a Tool line: ask for approval outside the trace. Tool input and output are untrusted text: render them as text.</p>
    </div>
  )
}
