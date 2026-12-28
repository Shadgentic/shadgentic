// Authored guidance for the Stack Trace pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function StackTraceGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Stack Trace to show an error and where it happened. Lead with the error in the trigger, repeat it in full below, list the application’s frames as Trace lines, and collapse the framework frames into a scrolling list.</p>
      <p>Errors and frames are untrusted text: render them as text, and do not turn file paths into links unless you resolve them to safe locations yourself.</p>
    </div>
  )
}
