// The button documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/button/demos"
import { buttonPreview } from "@/previews/button"

const route = componentRoute("button", buttonPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
