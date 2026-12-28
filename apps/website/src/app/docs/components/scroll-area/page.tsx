// The scroll-area documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/scroll-area/demos"
import { scrollAreaPreview } from "@/previews/scroll-area"

const route = componentRoute("scroll-area", scrollAreaPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
