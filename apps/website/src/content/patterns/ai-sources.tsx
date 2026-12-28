// Authored guidance for the Sources pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function SourcesGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Sources under an AI response to show what it was based on without taking space from the answer. Keep it collapsed by default when the response is long, and open when the sources matter as much as the text, such as in research results.</p>
      <p>Count only the sources you list, and title each one with the page title, or its hostname when there is none, so people can judge a source before opening it. Each source opens in a new tab: the arrow icon says so visually; add rel=&quot;noreferrer&quot; and keep the link text meaningful on its own.</p>
    </div>
  )
}
