// Spinner preview adapter: the installed Spinner at its default size.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Spinner } from "@/components/ui/spinner"

export const spinnerPreview: PreviewAdapter = {
  component: "spinner",
  anatomy: { parts: ["part.root"], render: () => <Spinner /> },
}
