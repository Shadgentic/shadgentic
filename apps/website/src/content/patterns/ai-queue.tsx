// Authored guidance for the Queue pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function QueueGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Queue to show an agent’s to-do list, grouped into the items still to do and the items completed. Keep the to-do section open while the agent works, and collapse the completed section so the remaining work stays in view.</p>
      <p>Count the items in each section’s trigger, and mark the item in progress. When everything is done, show only the completed section. Item titles come from the agent: treat them as untrusted text.</p>
    </div>
  )
}
