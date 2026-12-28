// Authored guidance for the Context pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function ContextGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Context to show how much of the model’s context window a conversation uses. Put the share in the trigger and the breakdown in the hover card: input, output and reasoning tokens, as muted labels with their values.</p>
      <p>The hover card is a supplement: keep the share readable in the trigger, since touch and keyboard users may not open the card. The figures are your data; compute them, do not read them from model output.</p>
    </div>
  )
}
