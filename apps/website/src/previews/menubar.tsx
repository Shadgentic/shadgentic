// Menubar preview adapter: the installed Menubar with its triggers, menus closed. Each menu is a
// Dropdown Menu rendered through a Portal after opening it; moving between menus, highlighting,
// selection and submenus are Base UI runtime, and the items are consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import MenubarBasic from "@/examples/menubar/basic"

export const menubarPreview: PreviewAdapter = {
  component: "menubar",
  anatomy: { parts: ["part.root", "part.trigger", "part.popup", "part.group", "part.label", "part.item", "part.item-icon", "part.shortcut", "part.separator", "part.checkbox-item", "part.checkbox-indicator", "part.radio-group", "part.radio-item", "part.radio-indicator", "part.sub-trigger", "part.sub-chevron", "part.sub-popup"], render: () => <MenubarBasic /> },
}
