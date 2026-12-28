// Command preview adapter: the installed Command with grouped items. Filtering, the active item,
// keyboard navigation and item actions are cmdk runtime, and the items are consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import CommandGroups from "@/examples/command/groups"

export const commandPreview: PreviewAdapter = {
  component: "command",
  anatomy: { parts: ["part.root", "part.label", "part.input-wrapper", "part.input-group", "part.input", "part.search-icon", "part.list", "part.empty", "part.group", "part.heading", "part.item", "part.item-icon", "part.item-check", "part.shortcut", "part.separator"], render: () => <CommandGroups /> },
}
