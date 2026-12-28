// Drawer preview adapter: the installed Drawer closed, with its trigger. An open modal would cover the
// documentation page, so the anatomy is shown after opening it; opening, focus and dismissal are
// Base UI runtime and the content is consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import DrawerBasic from "@/examples/drawer/basic"

export const drawerPreview: PreviewAdapter = {
  component: "drawer",
  anatomy: { parts: ["part.trigger", "part.backdrop", "part.viewport", "part.popup", "part.content", "part.header", "part.title", "part.description", "part.footer"], render: () => <DrawerBasic /> },
}
