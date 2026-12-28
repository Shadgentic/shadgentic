// Button Group preview adapter: the installed ButtonGroup for each orientation.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Button } from "@/components/ui/button"
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "@/components/ui/button-group"

export const buttonGroupPreview: PreviewAdapter = {
  component: "button-group",
  matrix: {
    rows: "prop.orientation",
    render: (v) => (
      <ButtonGroup aria-label="Pages" orientation={v["prop.orientation"] as never}>
        <Button variant="outline">Previous</Button>
        <Button variant="outline">1</Button>
        <Button variant="outline">Next</Button>
      </ButtonGroup>
    ),
  },
  anatomy: {
    parts: ["part.item", "part.text", "part.separator"],
    render: () => (
      <ButtonGroup aria-label="Zoom">
        <ButtonGroupText>Zoom</ButtonGroupText>
        <Button variant="outline">-</Button>
        <ButtonGroupSeparator />
        <Button variant="outline">+</Button>
      </ButtonGroup>
    ),
  },
}
