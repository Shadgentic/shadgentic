// Textarea preview adapter: the installed Textarea with a label, and its attribute-driven states.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export const textareaPreview: PreviewAdapter = {
  component: "textarea",
  states: {
    render: {
      "state.disabled": () => <Textarea aria-label="Disabled" placeholder="Disabled" disabled className="w-64" />,
      "state.invalid": () => <Textarea aria-label="Invalid" placeholder="Invalid" aria-invalid className="w-64" />,
    },
  },
  anatomy: {
    parts: ["part.placeholder"],
    render: () => (
      <div className="grid w-64 gap-1.5">
        <Label htmlFor="preview-textarea">Message</Label>
        <Textarea id="preview-textarea" placeholder="Type your message" />
      </div>
    ),
  },
}
