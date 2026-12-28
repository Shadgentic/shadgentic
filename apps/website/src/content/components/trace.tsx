// Authored guidance for Trace. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function TraceGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Trace to show the steps of a process your application reports, such as the actions of an agent: one line per step, with a status, and collapsible steps for detail like command output. Trace presents the information; running and tracking the steps stay in your application.</p>
      <p>Put the status in the text, for example “Failed to run pnpm lint”, since color, dimming and the shimmer are not enough. Avoid announcing every update; announce a step only when its outcome matters to the user.</p>
    </div>
  )
}
