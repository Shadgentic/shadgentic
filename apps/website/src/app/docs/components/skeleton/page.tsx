// The skeleton documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/skeleton/demos"
import { skeletonPreview } from "@/previews/skeleton"

const route = componentRoute("skeleton", skeletonPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
