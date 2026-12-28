// Authored guidance for Bubble. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function BubbleGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Bubble for the surface of a message. Pick one variant per sender or role and keep it consistent; use ghost for long assistant answers that should not be framed, and destructive only for errors, stated in the text as well.</p>
      <p>Bubble content is not interactive by default. To make it a link or a button, render it as one, so it gets a name, keyboard access and the focus ring. Give emoji reactions a text alternative.</p>
    </div>
  )
}
