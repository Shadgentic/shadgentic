// Marker preview adapter: the installed Marker for each variant the contract lists, and a composition
// with an icon and content. The default rendering is not interactive.

import { SearchIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker"

export const markerPreview: PreviewAdapter = {
  component: "marker",
  matrix: {
    rows: "prop.variant",
    render: (v) => (
      <Marker variant={v["prop.variant"] as never} className="w-64">
        <MarkerContent>Marker</MarkerContent>
      </Marker>
    ),
  },
  anatomy: {
    parts: ["part.root", "part.icon", "part.content", "part.rule"],
    render: () => (
      <div className="flex w-72 flex-col gap-4">
        <Marker>
          <MarkerIcon>
            <SearchIcon />
          </MarkerIcon>
          <MarkerContent>Explored 4 files</MarkerContent>
        </Marker>
        <Marker variant="separator">
          <MarkerContent>Today</MarkerContent>
        </Marker>
      </div>
    ),
  },
}
