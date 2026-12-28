// Authored guidance for the Chat pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function ChatGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Chat for the thread of a conversation with an agent: a header with the thread’s title and a reset action, the turns in a Message Scroller, and the prompt field below. Before the first prompt, show an Empty state that says what the agent can do.</p>
      <p>Show the agent’s work as Trace lines inside its turn, and code in Code Blocks. Replies and tool output are untrusted: render them as text, or through a sanitizing Markdown renderer.</p>
    </div>
  )
}
