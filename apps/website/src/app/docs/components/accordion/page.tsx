// The accordion documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/accordion/demos"
import { accordionPreview } from "@/previews/accordion"

const route = componentRoute("accordion", accordionPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
