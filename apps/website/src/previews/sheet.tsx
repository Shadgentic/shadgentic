// Sheet preview adapter: the installed Sheet closed, with its trigger. An open modal would cover the
// documentation page, so the anatomy is shown after opening it; opening, focus and dismissal are
// Base UI runtime and the content is consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import SheetBasic from "@/examples/sheet/basic"

export const sheetPreview: PreviewAdapter = {
  component: "sheet",
  anatomy: { parts: ["part.trigger", "part.backdrop", "part.popup", "part.close", "part.header", "part.title", "part.description"], render: () => <SheetBasic /> },
}
