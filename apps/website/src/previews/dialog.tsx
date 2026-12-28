// Dialog preview adapter: the installed Dialog closed, with its trigger. An open modal would cover the
// documentation page, so the anatomy is shown after opening it; opening, focus and dismissal are
// Base UI runtime and the content is consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import DialogBasic from "@/examples/dialog/basic"

export const dialogPreview: PreviewAdapter = {
  component: "dialog",
  anatomy: { parts: ["part.trigger", "part.backdrop", "part.popup", "part.close", "part.header", "part.title", "part.description", "part.footer"], render: () => <DialogBasic /> },
}
