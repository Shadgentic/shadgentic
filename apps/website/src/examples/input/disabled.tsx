import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function InputDisabled() {
  return (
    <div className="grid w-64 gap-1.5">
      <Label htmlFor="input-disabled">Username</Label>
      <Input id="input-disabled" defaultValue="taken-name" disabled />
    </div>
  )
}
