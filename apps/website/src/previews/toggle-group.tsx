// Toggle Group preview adapter: the installed ToggleGroup for each orientation, with items.

import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

const items = (
  <>
    <ToggleGroupItem value="left" aria-label="Align left"><AlignLeftIcon /></ToggleGroupItem>
    <ToggleGroupItem value="center" aria-label="Align center"><AlignCenterIcon /></ToggleGroupItem>
    <ToggleGroupItem value="right" aria-label="Align right"><AlignRightIcon /></ToggleGroupItem>
  </>
)

export const toggleGroupPreview: PreviewAdapter = {
  component: "toggle-group",
  matrix: { rows: "prop.orientation", render: (v) => <ToggleGroup aria-label="Alignment" variant="outline" defaultValue={["left"]} orientation={v["prop.orientation"] as never}>{items}</ToggleGroup> },
  anatomy: { parts: ["part.item"], render: () => <ToggleGroup aria-label="Alignment" variant="outline" spacing={0} defaultValue={["center"]}>{items}</ToggleGroup> },
}
