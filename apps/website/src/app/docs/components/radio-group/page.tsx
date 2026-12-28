// The radio-group documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/radio-group/demos"
import { radioGroupPreview } from "@/previews/radio-group"

const route = componentRoute("radio-group", radioGroupPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
