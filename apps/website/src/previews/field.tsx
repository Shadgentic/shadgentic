// Field preview adapter: the installed Field module for each orientation, and its states.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

const field = (props: Record<string, unknown> = {}) => (
  <Field className="w-64" {...props}>
    <FieldLabel htmlFor="preview-email">Email</FieldLabel>
    <Input id="preview-email" placeholder="name@example.com" aria-invalid={props["data-invalid"] ? true : undefined} disabled={!!props["data-disabled"]} />
    <FieldDescription>We never share it.</FieldDescription>
    {props["data-invalid"] ? <FieldError>Enter a valid email.</FieldError> : null}
  </Field>
)

export const fieldPreview: PreviewAdapter = {
  component: "field",
  matrix: { rows: "prop.orientation", render: (v) => field({ orientation: v["prop.orientation"] }) },
  states: { render: { "state.invalid": () => field({ "data-invalid": true }), "state.disabled": () => field({ "data-disabled": true }) } },
  anatomy: { parts: ["part.label", "part.description", "part.error"], render: () => field({ "data-invalid": true }) },
}
