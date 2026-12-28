import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function InputInvalid() {
  return (
    <div className="grid w-64 gap-1.5">
      <Label htmlFor="input-invalid">Email</Label>
      <Input id="input-invalid" type="email" defaultValue="not-an-email" aria-invalid aria-describedby="input-invalid-error" />
      <p id="input-invalid-error" className="text-sm text-destructive">
        Enter a valid email address.
      </p>
    </div>
  )
}
