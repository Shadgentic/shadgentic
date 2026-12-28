// Authored guidance for Accordion. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function AccordionGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Accordion to let people scan a list of headings and open only the sections they need, such as an FAQ. Use multiple when several sections are useful side by side.</p>
      <p>Keep trigger labels short and specific. Content that people always need should not hide behind a trigger.</p>
    </div>
  )
}
