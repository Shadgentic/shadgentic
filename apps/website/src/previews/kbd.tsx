// Kbd preview adapter: the installed Kbd with an icon and a label. Kbd is notation, not a control.

import { CommandIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Kbd } from "@/components/ui/kbd"

export const kbdPreview: PreviewAdapter = {
  component: "kbd",
  anatomy: {
    parts: ["part.icon", "part.label"],
    render: () => (
      <Kbd>
        <CommandIcon />K
      </Kbd>
    ),
  },
}
