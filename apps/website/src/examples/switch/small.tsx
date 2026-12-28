import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

export default function SwitchSmall() {
  return (
    <Label className="gap-2">
      <Switch size="sm" defaultChecked />
      Compact view
    </Label>
  )
}
