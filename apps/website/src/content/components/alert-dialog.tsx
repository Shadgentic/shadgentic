// Authored guidance for Alert Dialog. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function AlertDialogGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Alert Dialog only to confirm an action with consequences, such as deleting data. It interrupts the user, cannot be dismissed by clicking outside, and needs an explicit choice.</p>
      <p>Say what will happen in the title and description, and label the action with its outcome (Delete project rather than OK). The action itself is wired by your application.</p>
    </div>
  )
}
