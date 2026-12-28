import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

export default function CheckboxDisabled() {
  return (
    <Label className="gap-2">
      <Checkbox disabled />
      Unavailable option
    </Label>
  )
}
