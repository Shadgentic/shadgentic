import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function LabelDisabledField() {
  // The label has no disabled prop: it follows the enclosing group's data-disabled.
  return (
    <div className="group flex w-full max-w-xs flex-col gap-2" data-disabled="true">
      <Label htmlFor="label-locked">Username</Label>
      <Input id="label-locked" disabled defaultValue="shadgentic" />
    </div>
  )
}
