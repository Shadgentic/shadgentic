// Authored guidance for the Prompt Input pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function PromptInputGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Prompt Input for the field where a person writes to an agent. Show attached files as small Attachment chips above the text, each with a remove action, and keep the send button disabled while the field is empty.</p>
      <p>Attached files are untrusted input: show their names as text, and check type and size before you upload or read them. Add the Model Selector’s menus to the bottom addon when people can choose the model.</p>
    </div>
  )
}
