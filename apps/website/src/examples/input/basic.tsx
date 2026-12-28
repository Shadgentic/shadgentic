import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function InputBasic() {
  return (
    <div className="grid w-64 gap-1.5">
      <Label htmlFor="input-email">Email</Label>
      <Input id="input-email" type="email" placeholder="you@example.com" />
    </div>
  )
}
