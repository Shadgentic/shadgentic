// Authored guidance for Message. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function MessageGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Message to lay out one message of a conversation: the avatar beside a column holding the body, usually a Bubble, with an optional header and footer. Message only lays out; sending, delivery, history and who is the sender stay in your application.</p>
      <p>Name the sender in text, for example in the header, because alignment and color alone do not tell everyone who wrote a message. Give the transcript list or article semantics when it needs them, and announce new messages from one conversation-level live region rather than from each message.</p>
    </div>
  )
}
