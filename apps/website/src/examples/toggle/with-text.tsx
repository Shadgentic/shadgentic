import { BookmarkIcon } from "lucide-react"

import { Toggle } from "@/components/ui/toggle"

export default function ToggleWithText() {
  return (
    <Toggle variant="outline" defaultPressed>
      <BookmarkIcon data-icon="inline-start" />
      Bookmark
    </Toggle>
  )
}
