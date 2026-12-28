// Direction preview adapter: the provider renders no element and has no visual properties, so the
// preview shows its effect on a Base UI consumer in each direction rather than the provider itself
// (./direction/regions). No upstream example is included: upstream has none for Direction.

import type { PreviewAdapter } from "@/components/docs/previews"
import { DirectionPreviewRegions } from "@/previews/direction/regions"

export const directionPreview: PreviewAdapter = {
  component: "direction",
  anatomy: {
    parts: ["part.content"],
    render: () => <DirectionPreviewRegions />,
  },
}
