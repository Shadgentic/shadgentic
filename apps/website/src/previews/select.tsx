// Select preview adapter: the installed Select with its trigger, closed. The options are rendered
// through a Portal after opening; highlighting, typeahead, selection, scrolling and positioning are
// Base UI runtime, and the options are consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import SelectGroups from "@/examples/select/groups"

export const selectPreview: PreviewAdapter = {
  component: "select",
  anatomy: { parts: ["part.trigger", "part.value", "part.icon", "part.popup", "part.list", "part.scroll-up-button", "part.scroll-down-button", "part.group", "part.label", "part.item", "part.item-text", "part.item-indicator", "part.separator"], render: () => <SelectGroups /> },
}
