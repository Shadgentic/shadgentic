// Toggle preview adapter: the installed Toggle for each variant and size, and its states.

import { BoldIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Toggle } from "@/components/ui/toggle"

export const togglePreview: PreviewAdapter = {
  component: "toggle",
  matrix: {
    rows: "prop.variant",
    columns: "prop.size",
    // Icon-only by default; with the label part, the label follows the icon (when the icon part is on).
    render: (v, parts = []) =>
      parts.includes("part.label") ? (
        <Toggle variant={v["prop.variant"] as never} size={v["prop.size"] as never}>
          {parts.includes("part.icon-start") ? <BoldIcon data-icon="inline-start" /> : null}
          Bold
        </Toggle>
      ) : (
        <Toggle aria-label="Bold" variant={v["prop.variant"] as never} size={v["prop.size"] as never}>
          <BoldIcon />
        </Toggle>
      ),
  },
  states: {
    render: {
      "state.on": () => <Toggle aria-label="Bold" defaultPressed><BoldIcon /></Toggle>,
      "state.disabled": () => <Toggle aria-label="Bold" disabled><BoldIcon /></Toggle>,
      "state.invalid": () => <Toggle aria-label="Bold" aria-invalid><BoldIcon /></Toggle>,
    },
  },
  anatomy: {
    parts: ["part.icon-start", "part.label"],
    render: () => (
      <Toggle variant="outline">
        <BoldIcon data-icon="inline-start" />
        Bold
      </Toggle>
    ),
  },
}
