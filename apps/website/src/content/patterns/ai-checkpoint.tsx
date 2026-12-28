// Authored guidance for the Checkpoint pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function CheckpointGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Checkpoint to mark a point in a conversation the agent can return to, such as before a set of changes. Name what happened in the label, and offer Restore only when the conversation can actually return to that point.</p>
      <p>Restoring discards later work: ask before you restore, and say what will be lost. The Restore button needs a name that says which checkpoint it restores when several are on screen.</p>
    </div>
  )
}
