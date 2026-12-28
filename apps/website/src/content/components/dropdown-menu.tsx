// Authored guidance for Dropdown Menu. Explanations and recommendations only: specification facts come
// from the contract through the documentation dataset and are never restated here.

export default function DropdownMenuGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Dropdown Menu for a short list of actions or settings behind a button, such as account actions or the options of a row.</p>
      <p>Group related items under a label, keep destructive items last and visually distinct, and prefer a checkbox or radio item when the item toggles or selects a value rather than running an action. Keep submenus shallow.</p>
    </div>
  )
}
