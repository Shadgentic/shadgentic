// Authored guidance for Tabs. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function TabsGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Tabs to switch between related views of the same context, one at a time. Do not use Tabs for steps in a sequence or for navigation between pages.</p>
      <p>Keep labels short. Use the line variant where tabs sit on a page heading, the default variant inside cards and panels.</p>
    </div>
  )
}
