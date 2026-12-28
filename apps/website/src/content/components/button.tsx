// Authored guidance for Button. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function ButtonGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>
        Use one default button for the main action in a view, and secondary, outline or ghost buttons for the
        rest. Reserve destructive for actions that remove or lose data.
      </p>
      <p>
        Prefer a visible label. When a button shows only an icon, give it an accessible name, for example with
        <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">aria-label</code>.
      </p>
      <p>Use the link variant for navigation-like actions inside text, and render an anchor when the action navigates.</p>
    </div>
  )
}
