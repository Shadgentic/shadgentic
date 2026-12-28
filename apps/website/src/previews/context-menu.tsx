// Context Menu preview adapter: the installed Context Menu's trigger area. The menu opens at the
// pointer with a secondary click or a long press and is rendered through a Portal; invocation,
// highlighting, selection and submenus are Base UI runtime.

import type { PreviewAdapter } from "@/components/docs/previews"
import ContextMenuBasic from "@/examples/context-menu/basic"

export const contextMenuPreview: PreviewAdapter = {
  component: "context-menu",
  anatomy: { parts: ["part.trigger", "part.popup", "part.group", "part.label", "part.item", "part.item-icon", "part.shortcut", "part.separator", "part.checkbox-item", "part.checkbox-indicator", "part.radio-group", "part.radio-item", "part.radio-indicator", "part.sub-trigger", "part.sub-chevron", "part.sub-popup"], render: () => <ContextMenuBasic /> },
}
