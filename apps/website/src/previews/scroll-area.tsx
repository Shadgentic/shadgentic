// Scroll Area preview adapter: the installed ScrollArea around overflowing content. Scrollbars are
// mounted by Base UI when content overflows, at runtime.

import type { PreviewAdapter } from "@/components/docs/previews"
import { ScrollArea } from "@/components/ui/scroll-area"

export const scrollAreaPreview: PreviewAdapter = {
  component: "scroll-area",
  anatomy: {
    parts: ["part.root", "part.viewport", "part.scrollbar", "part.thumb"],
    render: () => (
      <ScrollArea className="h-40 w-56 rounded-lg border">
        <div className="flex flex-col gap-2 p-3 text-sm">
          {Array.from({ length: 20 }, (_, i) => (
            <div key={i}>Release v1.{i}</div>
          ))}
        </div>
      </ScrollArea>
    ),
  },
}
