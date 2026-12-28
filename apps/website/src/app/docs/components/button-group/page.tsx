// The button-group documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/button-group/demos"
import { buttonGroupPreview } from "@/previews/button-group"

const route = componentRoute("button-group", buttonGroupPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
