// Authored guidance for Resizable. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function ResizableGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Resizable when people need to trade space between regions, such as a sidebar and an editor or a list and its detail.</p>
      <p>Set minimum sizes so the content of each panel stays usable, and make a panel collapsible when hiding it is a common task. Persist the layout with the layout callbacks of the group when people expect it to survive a reload.</p>
      <p>Keep the handle focusable: keyboard users resize with the arrow keys from the handle.</p>
    </div>
  )
}
