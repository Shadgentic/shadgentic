// Popover preview adapter: the installed Popover, open by default so the panel is visible. Opening,
// focus management and placement are Base UI runtime; the content is consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"

export const popoverPreview: PreviewAdapter = {
  component: "popover",
  anatomy: {
    parts: ["part.trigger", "part.positioner", "part.popup", "part.header", "part.title", "part.description"],
    render: () => (
      <div className="flex min-h-48 items-start justify-center">
        <Popover defaultOpen modal={false}>
          <PopoverTrigger render={<Button variant="outline" />}>Details</PopoverTrigger>
          <PopoverContent>
            <PopoverHeader>
              <PopoverTitle>Storage</PopoverTitle>
              <PopoverDescription>You have used 3.2 GB of 5 GB.</PopoverDescription>
            </PopoverHeader>
          </PopoverContent>
        </Popover>
      </div>
    ),
  },
}
