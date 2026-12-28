// The toggle-group documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/toggle-group/demos"
import { toggleGroupPreview } from "@/previews/toggle-group"

const route = componentRoute("toggle-group", toggleGroupPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
