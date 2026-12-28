// The chart documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos (recharts loads here only).

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/chart/demos"
import { chartPreview } from "@/previews/chart"

const route = componentRoute("chart", chartPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
