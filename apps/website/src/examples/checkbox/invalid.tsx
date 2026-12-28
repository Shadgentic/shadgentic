import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

export default function CheckboxInvalid() {
  return (
    <div className="grid gap-1.5">
      <Label className="gap-2">
        <Checkbox aria-invalid aria-describedby="example-terms-error" />
        Accept terms
      </Label>
      <p id="example-terms-error" className="text-sm text-destructive">
        You must accept the terms.
      </p>
    </div>
  )
}
