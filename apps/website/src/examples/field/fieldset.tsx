import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export default function FieldFieldset() {
  return (
    <FieldSet className="w-72">
      <FieldLegend>Shipping address</FieldLegend>
      <FieldDescription>Where should we send your order?</FieldDescription>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="field-set-street">Street</FieldLabel>
          <Input id="field-set-street" />
        </Field>
        <Field>
          <FieldLabel htmlFor="field-set-city">City</FieldLabel>
          <Input id="field-set-city" />
        </Field>
      </FieldGroup>
    </FieldSet>
  )
}
