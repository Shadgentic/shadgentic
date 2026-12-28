// Switch preview adapter: the installed Switch for each size, and its attribute-driven states.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

export const switchPreview: PreviewAdapter = {
  component: "switch",
  matrix: { rows: "prop.size", render: (v) => <Switch aria-label={`Size ${v["prop.size"]}`} size={v["prop.size"] as never} defaultChecked /> },
  states: {
    render: {
      "state.checked": () => <Switch aria-label="Checked" defaultChecked />,
      "state.disabled": () => <Switch aria-label="Disabled" disabled />,
      "state.invalid": () => <Switch aria-label="Invalid" aria-invalid />,
    },
  },
  anatomy: {
    parts: ["part.thumb"],
    render: () => (
      <Label className="gap-2">
        <Switch defaultChecked />
        Airplane mode
      </Label>
    ),
  },
}
