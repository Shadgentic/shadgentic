// Authored guidance for Breadcrumb. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function BreadcrumbGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Breadcrumb to show where a page sits in a hierarchy and to let people move up it. Keep the current page last and do not make it a link.</p>
      <p>Collapse middle levels into an ellipsis when the trail is long, and pass a router link through the render prop in client-routed apps.</p>
    </div>
  )
}
