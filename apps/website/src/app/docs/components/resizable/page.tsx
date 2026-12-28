// The resizable documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/resizable/demos"
import { resizablePreview } from "@/previews/resizable"

const route = componentRoute("resizable", resizablePreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
