// The field documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/field/demos"
import { fieldPreview } from "@/previews/field"

const route = componentRoute("field", fieldPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
