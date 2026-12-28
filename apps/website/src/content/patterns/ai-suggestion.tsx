// Authored guidance for the Suggestion pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function SuggestionGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Suggestion to offer prompts a person can send with one click. Keep each label short, keep the row on one line, and let it scroll when it is wider than its container.</p>
      <p>Sending a suggestion is your action: send exactly its label, and treat suggestions an agent produces as untrusted text.</p>
    </div>
  )
}
