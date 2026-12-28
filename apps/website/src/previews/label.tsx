// Label preview adapter: the installed Label, with the external contexts that disable it. The
// label has no disabled prop; the previews put it inside a disabled group or after a disabled peer.

import { MailIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Label } from "@/components/ui/label"

export const labelPreview: PreviewAdapter = {
  component: "label",
  states: {
    render: {
      "state.group-disabled": () => (
        <div className="group" data-disabled="true">
          <Label>Inside a disabled group</Label>
        </div>
      ),
      "state.peer-disabled": () => (
        <div className="flex items-center gap-2">
          <input type="checkbox" disabled aria-label="Disabled control" className="peer" />
          <Label>After a disabled control</Label>
        </div>
      ),
    },
  },
  anatomy: {
    parts: ["part.icon", "part.label"],
    render: () => (
      <Label>
        <MailIcon />
        Email
      </Label>
    ),
  },
}
