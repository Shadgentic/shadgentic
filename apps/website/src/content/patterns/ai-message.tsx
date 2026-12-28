// Authored guidance for the Message pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function MessageGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Message for each turn of a conversation with an agent. Put the user’s prompt in a muted Bubble on a Message aligned to the end, and the assistant’s reply on a Message aligned to the start, as text with code in Code Blocks.</p>
      <p>Give every action an icon Button with an accessible name and a Tooltip naming it. The reply is untrusted model output: render it as text, or through a Markdown renderer that sanitizes it; never inject it as HTML.</p>
    </div>
  )
}
