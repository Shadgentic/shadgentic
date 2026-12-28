import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

export default function RadioGroupBasic() {
  return (
    <RadioGroup defaultValue="card" aria-label="Payment method">
      <Label className="gap-2">
        <RadioGroupItem value="card" />
        Card
      </Label>
      <Label className="gap-2">
        <RadioGroupItem value="transfer" />
        Bank transfer
      </Label>
    </RadioGroup>
  )
}
