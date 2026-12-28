import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

export default function RadioGroupDisabledItem() {
  return (
    <RadioGroup defaultValue="standard" aria-label="Shipping">
      <Label className="gap-2">
        <RadioGroupItem value="standard" />
        Standard
      </Label>
      <Label className="gap-2">
        <RadioGroupItem value="express" disabled />
        Express (unavailable)
      </Label>
    </RadioGroup>
  )
}
