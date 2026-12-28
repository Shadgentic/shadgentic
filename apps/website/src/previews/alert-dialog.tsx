// Alert Dialog preview adapter: the installed Alert Dialog closed, with its trigger. An open modal would cover the
// documentation page, so the anatomy is shown after opening it; opening, focus and dismissal are
// Base UI runtime and the content is consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import AlertDialogBasic from "@/examples/alert-dialog/basic"

export const alertDialogPreview: PreviewAdapter = {
  component: "alert-dialog",
  anatomy: { parts: ["part.trigger", "part.backdrop", "part.popup", "part.header", "part.title", "part.description", "part.footer", "part.action", "part.cancel"], render: () => <AlertDialogBasic /> },
}
