// Input preview adapter: the installed Input with a label, and its attribute-driven states. The
// value is consumer data: the preview shows a placeholder only.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export const inputPreview: PreviewAdapter = {
  component: "input",
  states: {
    render: {
      "state.disabled": () => <Input aria-label="Disabled" placeholder="Disabled" disabled className="w-56" />,
      "state.invalid": () => <Input aria-label="Invalid" placeholder="Invalid" aria-invalid className="w-56" />,
    },
  },
  anatomy: {
    parts: ["part.placeholder"],
    render: () => (
      <div className="grid w-56 gap-1.5">
        <Label htmlFor="preview-input">Email</Label>
        <Input id="preview-input" type="email" placeholder="you@example.com" />
      </div>
    ),
  },
}
