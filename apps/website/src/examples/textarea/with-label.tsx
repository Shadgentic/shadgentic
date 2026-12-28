import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export default function TextareaWithLabel() {
  return (
    <div className="grid w-72 gap-1.5">
      <Label htmlFor="example-feedback">Feedback</Label>
      <Textarea id="example-feedback" placeholder="What can we improve?" />
    </div>
  )
}
