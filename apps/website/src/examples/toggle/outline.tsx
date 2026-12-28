import { ItalicIcon } from "lucide-react"

import { Toggle } from "@/components/ui/toggle"

export default function ToggleOutline() {
  return (
    <Toggle aria-label="Italic" variant="outline">
      <ItalicIcon />
    </Toggle>
  )
}
