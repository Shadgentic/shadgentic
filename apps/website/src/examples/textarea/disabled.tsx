import { Textarea } from "@/components/ui/textarea"

export default function TextareaDisabled() {
  return <Textarea aria-label="Notes" defaultValue="Read-only notes" disabled className="w-72" />
}
