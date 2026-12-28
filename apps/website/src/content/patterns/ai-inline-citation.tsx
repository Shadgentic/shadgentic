// Authored guidance for the Inline Citation pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function InlineCitationGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Inline Citation to cite a source right after the sentence it supports. Show the source’s hostname in the trigger, and its title, an optional description and the link in the hover card.</p>
      <p>Sources an agent cites are untrusted: show their title and description as text, check the URL’s scheme before you link it, and open it in a new tab without a referrer.</p>
    </div>
  )
}
