import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/components/ui/field"

export default function FieldChoiceCard() {
  return (
    <FieldLabel htmlFor="field-card-backup" className="w-80">
      <Field orientation="horizontal">
        <Checkbox id="field-card-backup" defaultChecked />
        <FieldContent>
          <FieldTitle>Daily backups</FieldTitle>
          <FieldDescription>Keep seven days of snapshots.</FieldDescription>
        </FieldContent>
      </Field>
    </FieldLabel>
  )
}
