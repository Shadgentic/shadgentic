// Authored guidance for Select. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function SelectGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Select to choose one value, or several with multiple, from a known list of options when space is limited or the list is long enough that radio buttons would crowd the form.</p>
      <p>Always give the trigger a visible label, typically through a Field. A placeholder describes the expected choice but does not name the control and disappears once a value is chosen.</p>
      <p>Prefer Native Select when the platform&apos;s own picker is preferable, for example on touch devices, and Radio Group when there are only a few options that benefit from being visible at once.</p>
    </div>
  )
}
