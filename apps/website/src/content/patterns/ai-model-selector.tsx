// Authored guidance for the Model Selector pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function ModelSelectorGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Model Selector to let a person choose the model and the reasoning effort for the next prompt, from menus in the prompt field. Show the current choice in each trigger, and group models under labels.</p>
      <p>Each menu is a Dropdown Menu with radio items, so keyboard access and focus are the menu’s. The list of models is your data: load it from your configuration, not from a model’s output.</p>
    </div>
  )
}
