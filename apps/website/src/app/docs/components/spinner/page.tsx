// The spinner documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/spinner/demos"
import { spinnerPreview } from "@/previews/spinner"

const route = componentRoute("spinner", spinnerPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
