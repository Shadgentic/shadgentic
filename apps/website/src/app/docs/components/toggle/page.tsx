// The toggle documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/toggle/demos"
import { togglePreview } from "@/previews/toggle"

const route = componentRoute("toggle", togglePreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
