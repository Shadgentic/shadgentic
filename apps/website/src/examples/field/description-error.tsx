import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export default function FieldDescriptionError() {
  return (
    <Field className="w-72" data-invalid="true">
      <FieldLabel htmlFor="field-error-email">Email</FieldLabel>
      <Input id="field-error-email" aria-invalid aria-describedby="field-error-email-help field-error-email-error" defaultValue="ada@" />
      <FieldDescription id="field-error-email-help">We never share it.</FieldDescription>
      <FieldError id="field-error-email-error">Enter a valid email address.</FieldError>
    </Field>
  )
}
