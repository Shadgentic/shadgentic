import { Textarea } from "@/components/ui/textarea"

export default function TextareaInvalid() {
  return (
    <div className="grid w-72 gap-1.5">
      <Textarea aria-label="Bio" aria-invalid aria-describedby="example-bio-error" />
      <p id="example-bio-error" className="text-sm text-destructive">
        Write at least one sentence.
      </p>
    </div>
  )
}
