// Aspect Ratio preview adapter: the installed AspectRatio with a muted placeholder. The ratio is
// continuous, so the preview shows one value; the examples show others.

import type { PreviewAdapter } from "@/components/docs/previews"
import { AspectRatio } from "@/components/ui/aspect-ratio"

export const aspectRatioPreview: PreviewAdapter = {
  component: "aspect-ratio",
  anatomy: {
    parts: ["part.root"],
    render: () => (
      <div className="w-64">
        <AspectRatio ratio={16 / 9} className="rounded-lg bg-muted" />
      </div>
    ),
  },
}
