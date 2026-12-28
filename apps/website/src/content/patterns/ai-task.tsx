// Authored guidance for the Task pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function TaskGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Task to show what an agent is working on and the steps it took. Write the trigger in the present tense while the task runs and keep it open; switch to the past tense and collapse it when it is done, or report the failure.</p>
      <p>Put several tasks in one Trace when an agent works through them in turn. Step titles come from the agent: treat them as untrusted text.</p>
    </div>
  )
}
