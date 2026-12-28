// Authored guidance for Toast. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function ToastGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Toast for brief, non-blocking feedback about something that just happened, such as a saved change or a finished upload. Mount one Toaster near the root of the application and add toasts through its manager; for messages that must stay in the page, use Alert, and for decisions that block the user, use Alert Dialog.</p>
      <p>Toasts close on their own, so never put the only way to complete a task in one: give toasts that need action no timeout, keep the action also available elsewhere, and reserve high priority for urgent messages, which interrupt screen reader users.</p>
    </div>
  )
}
