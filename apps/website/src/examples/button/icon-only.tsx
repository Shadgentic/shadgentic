import { PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function ButtonIconOnly() {
  // Icon-only buttons have no visible text, so they need an accessible name.
  return (
    <Button size="icon" variant="outline" aria-label="Add item">
      <PlusIcon />
    </Button>
  )
}
