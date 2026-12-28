// Authored guidance for Collapsible. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function CollapsibleGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Collapsible to show and hide one region of secondary content, such as details under a summary. For a list of sections that open independently or one at a time, use Accordion.</p>
      <p>Collapsible adds no styling: style the trigger (often a Button) and the content yourself, and give the trigger a label that names what it reveals.</p>
    </div>
  )
}
