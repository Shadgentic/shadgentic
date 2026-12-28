// Sonner preview adapter: the installed Toaster with a button that shows a toast. sonner renders the
// toasts on the client after the button is pressed and styles them with its own stylesheet; the
// messages are consumer data.

import type { PreviewAdapter } from "@/components/docs/previews"
import SonnerDescription from "@/examples/sonner/description"

export const sonnerPreview: PreviewAdapter = {
  component: "sonner",
  anatomy: { parts: ["part.toaster", "part.toast", "part.icon", "part.title", "part.description", "part.action", "part.cancel", "part.close"], render: () => <SonnerDescription /> },
}
