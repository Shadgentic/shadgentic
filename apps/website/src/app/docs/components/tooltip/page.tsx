// The tooltip documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/tooltip/demos"
import { tooltipPreview } from "@/previews/tooltip"

const route = componentRoute("tooltip", tooltipPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
