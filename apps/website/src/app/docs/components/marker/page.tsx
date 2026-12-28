// The marker documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/marker/demos"
import { markerPreview } from "@/previews/marker"

const route = componentRoute("marker", markerPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
