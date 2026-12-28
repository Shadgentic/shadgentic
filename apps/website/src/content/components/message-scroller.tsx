// Authored guidance for Message Scroller. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function MessageScrollerGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Message Scroller to contain a transcript that grows, such as a conversation with an agent: it opens at the end, follows new messages while the reader is at the end, keeps a new turn near the top when you mark it as a scroll anchor, and offers buttons to return to the start or end. Give it a height through its container; it fills it.</p>
      <p>Keep loading history, streaming and storing messages in your application, and render each message, marker or typing row as one item with a stable message id. The content is a log for assistive technology, so do not add another live region around it, and give the region a name that fits your page when Messages does not.</p>
    </div>
  )
}
