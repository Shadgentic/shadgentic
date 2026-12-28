import { Field, FieldLabel } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"

export default function FieldHorizontal() {
  return (
    <Field orientation="horizontal" className="w-72">
      <Switch id="field-horizontal-updates" />
      <FieldLabel htmlFor="field-horizontal-updates">Email me product updates</FieldLabel>
    </Field>
  )
}
