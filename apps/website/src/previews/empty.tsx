// Empty preview adapter: the installed Empty for each media variant the contract lists, and a
// composition with every part.

import { InboxIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

export const emptyPreview: PreviewAdapter = {
  component: "empty",
  matrix: {
    rows: "prop.media-variant",
    render: (v) => (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant={v["prop.media-variant"] as never}>
            <InboxIcon aria-hidden />
          </EmptyMedia>
          <EmptyTitle>No messages</EmptyTitle>
        </EmptyHeader>
      </Empty>
    ),
  },
  anatomy: {
    parts: ["part.header", "part.media", "part.icon", "part.title", "part.description", "part.content"],
    render: () => (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <InboxIcon aria-hidden />
          </EmptyMedia>
          <EmptyTitle>No messages</EmptyTitle>
          <EmptyDescription>New messages appear here.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button size="sm">Compose</Button>
        </EmptyContent>
      </Empty>
    ),
  },
}
