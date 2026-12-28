// Dropdown Menu preview adapter: the installed Dropdown Menu closed, with its trigger. The popup is
// rendered through a Portal after opening it; highlighting, selection and submenus are Base UI
// runtime and the items are consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import DropdownMenuBasic from "@/examples/dropdown-menu/basic"

export const dropdownMenuPreview: PreviewAdapter = {
  component: "dropdown-menu",
  anatomy: { parts: ["part.trigger", "part.popup", "part.group", "part.label", "part.item", "part.item-icon", "part.shortcut", "part.separator", "part.checkbox-item", "part.checkbox-indicator", "part.radio-group", "part.radio-item", "part.radio-indicator", "part.sub-trigger", "part.sub-chevron", "part.sub-popup"], render: () => <DropdownMenuBasic /> },
}
