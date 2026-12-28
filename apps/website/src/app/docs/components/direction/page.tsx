// The direction documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/direction/demos"
import { directionPreview } from "@/previews/direction"

const route = componentRoute("direction", directionPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
