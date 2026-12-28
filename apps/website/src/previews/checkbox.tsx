// Checkbox preview adapter: the installed Checkbox with a label, and its attribute-driven states.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

export const checkboxPreview: PreviewAdapter = {
  component: "checkbox",
  states: {
    render: {
      "state.checked": () => <Checkbox aria-label="Checked" defaultChecked />,
      "state.indeterminate": () => <Checkbox aria-label="Indeterminate" indeterminate />,
      "state.disabled": () => <Checkbox aria-label="Disabled" disabled />,
      "state.invalid": () => <Checkbox aria-label="Invalid" aria-invalid />,
    },
  },
  anatomy: {
    parts: ["part.indicator"],
    render: () => (
      <Label className="gap-2">
        <Checkbox defaultChecked />
        Accept terms
      </Label>
    ),
  },
}
