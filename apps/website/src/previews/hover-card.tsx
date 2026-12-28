// Hover Card preview adapter: the installed Hover Card, open by default so the card is visible.
// Delays and placement are Base UI runtime; the preview is consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"

export const hoverCardPreview: PreviewAdapter = {
  component: "hover-card",
  anatomy: {
    parts: ["part.trigger", "part.positioner", "part.popup"],
    render: () => (
      <div className="flex min-h-40 items-start justify-center">
        <HoverCard defaultOpen>
          <HoverCardTrigger href="#" className="text-sm font-medium underline underline-offset-4">
            @shadgentic
          </HoverCardTrigger>
          <HoverCardContent>Contract-backed components and documentation.</HoverCardContent>
        </HoverCard>
      </div>
    ),
  },
}
