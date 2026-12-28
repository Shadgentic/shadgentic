import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

export default function SwitchDisabled() {
  return (
    <Label className="gap-2">
      <Switch disabled />
      Unavailable setting
    </Label>
  )
}
