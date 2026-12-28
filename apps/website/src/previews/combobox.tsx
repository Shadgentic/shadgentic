// Combobox preview adapter: the installed Combobox with its input, closed. The suggestions are rendered
// through a Portal after opening; typing, filtering, highlighting, selection and chips are Base UI
// runtime, and the items are consumer data.

import type { PreviewAdapter } from "@/components/docs/previews"
import ComboboxGroups from "@/examples/combobox/groups"

export const comboboxPreview: PreviewAdapter = {
  component: "combobox",
  anatomy: { parts: ["part.input-group", "part.trigger", "part.trigger-icon", "part.clear", "part.chips", "part.chip", "part.chip-remove", "part.chip-input", "part.popup", "part.list", "part.empty", "part.group", "part.label", "part.item", "part.item-indicator", "part.separator"], render: () => <ComboboxGroups /> },
}
