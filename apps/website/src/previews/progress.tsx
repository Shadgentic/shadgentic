// Progress preview adapter: the installed Progress with a label and a value.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"

export const progressPreview: PreviewAdapter = {
  component: "progress",
  anatomy: {
    parts: ["part.label", "part.value", "part.track", "part.indicator"],
    render: () => (
      <Progress value={60} className="w-64">
        <ProgressLabel>Uploading</ProgressLabel>
        <ProgressValue />
      </Progress>
    ),
  },
}
