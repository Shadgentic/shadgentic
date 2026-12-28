import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

export default function RadioGroupInvalid() {
  return (
    <div className="grid gap-1.5">
      <RadioGroup aria-label="Plan" aria-describedby="example-plan-error">
        <Label className="gap-2">
          <RadioGroupItem value="free" aria-invalid />
          Free
        </Label>
        <Label className="gap-2">
          <RadioGroupItem value="pro" aria-invalid />
          Pro
        </Label>
      </RadioGroup>
      <p id="example-plan-error" className="text-sm text-destructive">
        Choose a plan.
      </p>
    </div>
  )
}
