// The label documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/label/demos"
import { labelPreview } from "@/previews/label"

const route = componentRoute("label", labelPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
