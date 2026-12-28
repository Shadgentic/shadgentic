// Chart preview adapter: a bar chart of two series in the chart-1 and chart-2 palette with its grid,
// axis, tooltip and legend. recharts is client-only code, so the chart is composed in a client module
// (./chart/bar-chart). Recharts renders only its wrapper at the container's initial dimension on the
// server and draws the chart on the client; the tooltip appears only while a bar is active, so it is
// shown live. No upstream example is included: each uses raw colors or pixel sizes, which examples
// must not carry (docs/discovery/0026).

import type { PreviewAdapter } from "@/components/docs/previews"
import { ChartPreviewBarChart } from "@/previews/chart/bar-chart"

export const chartPreview: PreviewAdapter = {
  component: "chart",
  anatomy: {
    parts: ["part.root", "part.legend", "part.legend-item", "part.legend-indicator"],
    render: () => <ChartPreviewBarChart />,
  },
}
