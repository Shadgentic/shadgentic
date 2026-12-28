// Authored guidance for the Plan pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function PlanGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Plan when an agent states the steps it will take before acting, and to show its progress through them. Title the plan in the trigger and count the steps done in its description.</p>
      <p>Mark each step done, in progress or pending as the agent works, and keep the plan open while it streams. Plan text comes from the model: treat it as untrusted.</p>
    </div>
  )
}
