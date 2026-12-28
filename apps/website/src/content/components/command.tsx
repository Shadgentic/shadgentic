// Authored guidance for Command. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function CommandGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Command to let people find and run actions by typing, as in a command palette. To choose a value that the form keeps, use Combobox or Select instead.</p>
      <p>Each item runs your own action, and CommandShortcut only displays a key hint: implement the key bindings, including any shortcut that opens CommandDialog, in your application and keep the hints accurate.</p>
    </div>
  )
}
