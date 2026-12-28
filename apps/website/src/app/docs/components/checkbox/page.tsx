// The checkbox documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/checkbox/demos"
import { checkboxPreview } from "@/previews/checkbox"

const route = componentRoute("checkbox", checkboxPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
