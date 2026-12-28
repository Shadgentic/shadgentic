// Radio Group preview adapter: the installed RadioGroup with labelled items; one is selected.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

export const radioGroupPreview: PreviewAdapter = {
  component: "radio-group",
  anatomy: {
    parts: ["part.item", "part.indicator"],
    render: () => (
      <RadioGroup defaultValue="comfortable" aria-label="Density">
        {["default", "comfortable", "compact"].map((v) => (
          <Label key={v} className="gap-2">
            <RadioGroupItem value={v} />
            {v[0]!.toUpperCase() + v.slice(1)}
          </Label>
        ))}
      </RadioGroup>
    ),
  },
}
