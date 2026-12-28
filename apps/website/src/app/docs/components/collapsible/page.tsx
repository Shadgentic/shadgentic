// The collapsible documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/collapsible/demos"
import { collapsiblePreview } from "@/previews/collapsible"

const route = componentRoute("collapsible", collapsiblePreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
