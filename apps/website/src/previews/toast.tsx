// Toast preview adapter: the installed Toaster with a button that adds a toast. Toasts appear in the
// viewport at the edge of the screen only after the button is pressed, so the anatomy is shown then;
// adding, timers and stacking are Base UI runtime and the messages are consumer data.

import type { PreviewAdapter } from "@/components/docs/previews"
import ToastBasic from "@/examples/toast/basic"

export const toastPreview: PreviewAdapter = {
  component: "toast",
  anatomy: { parts: ["part.viewport", "part.toast", "part.content", "part.icon", "part.text", "part.title", "part.description", "part.action", "part.close"], render: () => <ToastBasic /> },
}
