import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function InputFile() {
  return (
    <div className="grid w-64 gap-1.5">
      <Label htmlFor="input-file">Avatar</Label>
      <Input id="input-file" type="file" />
    </div>
  )
}
