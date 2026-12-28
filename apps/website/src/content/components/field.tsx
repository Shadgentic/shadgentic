// Authored guidance for Field. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function FieldGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Field to lay out a control with its label, description and error. Field presents state only: mark it data-invalid or data-disabled and keep validation in your form logic.</p>
      <p>Give every control a label, and connect descriptions and errors with aria-describedby.</p>
    </div>
  )
}
