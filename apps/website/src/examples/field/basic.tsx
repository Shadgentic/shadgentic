import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export default function FieldBasic() {
  return (
    <Field className="w-72">
      <FieldLabel htmlFor="field-basic-name">Name</FieldLabel>
      <Input id="field-basic-name" placeholder="Ada Lovelace" />
    </Field>
  )
}
