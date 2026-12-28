// Separator preview adapter: how to render the installed Separator for values the contract
// defines. Which orientations exist always comes from the contract.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Separator } from "@/components/ui/separator"

export const separatorPreview: PreviewAdapter = {
  component: "separator",
  matrix: {
    rows: "prop.orientation",
    render: (v) =>
      v["prop.orientation"] === "vertical" ? (
        <div className="flex h-8 items-center">
          <Separator orientation="vertical" />
        </div>
      ) : (
        <div className="w-32">
          <Separator orientation={v["prop.orientation"] as never} />
        </div>
      ),
  },
}
