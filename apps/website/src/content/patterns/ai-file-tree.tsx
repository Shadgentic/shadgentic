// Authored guidance for the File Tree pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function FileTreeGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use File Tree to show files and folders, such as the files an agent changed. Folders open and close like any Collapsible; files are ghost Buttons, and the selected one carries aria-current.</p>
      <p>File names are untrusted content: show them as text. What selecting a file does, such as opening a diff, is yours to implement.</p>
    </div>
  )
}
