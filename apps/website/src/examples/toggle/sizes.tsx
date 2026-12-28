import { UnderlineIcon } from "lucide-react"

import { Toggle } from "@/components/ui/toggle"

export default function ToggleSizes() {
  return (
    <div className="flex items-center gap-2">
      {(["sm", "default", "lg"] as const).map((size) => (
        <Toggle key={size} aria-label={`Underline (${size})`} size={size}>
          <UnderlineIcon />
        </Toggle>
      ))}
    </div>
  )
}
