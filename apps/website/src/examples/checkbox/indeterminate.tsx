import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

export default function CheckboxIndeterminate() {
  return (
    <Label className="gap-2">
      <Checkbox indeterminate />
      Select all (some selected)
    </Label>
  )
}
