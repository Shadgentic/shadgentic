// Authored guidance for Dialog. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function DialogGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Dialog for a focused task or information that needs a response before returning to the page, such as editing a record or confirming details.</p>
      <p>Keep a title in every dialog, and keep the content short; long flows belong on their own page. A non-modal dialog (modal false) leaves the page usable behind it.</p>
    </div>
  )
}
