// Authored guidance for Tooltip. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function TooltipGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Tooltip for a short, supplementary label, such as the name of an icon button or its keyboard shortcut. Keep essential information and anything interactive out of it: touch screens may never show it.</p>
      <p>Wrap groups of tooltips, such as a toolbar, in one TooltipProvider so that moving between them opens the next one without another delay.</p>
      <p>An icon-only trigger still needs its own accessible name; the tooltip describes it.</p>
    </div>
  )
}
