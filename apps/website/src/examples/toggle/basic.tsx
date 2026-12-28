import { BoldIcon } from "lucide-react"

import { Toggle } from "@/components/ui/toggle"

export default function ToggleBasic() {
  return (
    <Toggle aria-label="Bold">
      <BoldIcon />
    </Toggle>
  )
}
