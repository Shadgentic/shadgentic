// Item preview adapter: the installed Item for each variant and size the contract lists, and a
// composition with media, content and actions. The default rendering is not interactive.

import { FileIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Button } from "@/components/ui/button"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"

export const itemPreview: PreviewAdapter = {
  component: "item",
  matrix: {
    rows: "prop.variant",
    columns: "prop.size",
    render: (v) => (
      <Item variant={v["prop.variant"] as never} size={v["prop.size"] as never} className="w-56">
        <ItemContent>
          <ItemTitle>Item</ItemTitle>
        </ItemContent>
      </Item>
    ),
  },
  anatomy: {
    parts: ["part.media", "part.icon", "part.content", "part.title", "part.description", "part.actions"],
    render: () => (
      <Item variant="outline" className="w-80">
        <ItemMedia variant="icon">
          <FileIcon aria-hidden />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Report.pdf</ItemTitle>
          <ItemDescription>Updated yesterday</ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button variant="outline" size="sm">
            Open
          </Button>
        </ItemActions>
      </Item>
    ),
  },
}
