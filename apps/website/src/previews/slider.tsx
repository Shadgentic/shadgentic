// Slider preview adapter: the installed Slider for each orientation, and a range composition.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Slider } from "@/components/ui/slider"

export const sliderPreview: PreviewAdapter = {
  component: "slider",
  matrix: {
    rows: "prop.orientation",
    render: (v) => (
      <div className={v["prop.orientation"] === "vertical" ? "h-40" : "w-56"}>
        <Slider aria-label="Volume" defaultValue={[40]} orientation={v["prop.orientation"] as never} />
      </div>
    ),
  },
  states: { render: { "state.disabled": () => <div className="w-56"><Slider aria-label="Disabled" defaultValue={[40]} disabled /></div> } },
  anatomy: { parts: ["part.track", "part.range", "part.thumb"], render: () => <div className="w-56"><Slider aria-label="Price range" defaultValue={[20, 80]} /></div> },
}
