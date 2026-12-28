// Tooltip preview adapter: the installed Tooltip, open by default so the popup and its arrow are
// visible. Opening, delays and placement are Base UI runtime; the label is consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const tooltip = (side: "top" | "bottom" | "left" | "right" | "inline-start" | "inline-end" = "top") => (
  <div className="flex min-h-24 items-center justify-center px-16">
    <Tooltip defaultOpen>
      <TooltipTrigger render={<Button variant="outline" />}>Save</TooltipTrigger>
      <TooltipContent side={side}>
        Save changes <Kbd>⌘S</Kbd>
      </TooltipContent>
    </Tooltip>
  </div>
)

export const tooltipPreview: PreviewAdapter = {
  component: "tooltip",
  anatomy: { parts: ["part.trigger", "part.positioner", "part.popup", "part.arrow", "part.kbd"], render: () => tooltip() },
}
