// The empty documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/empty/demos"
import { emptyPreview } from "@/previews/empty"

const route = componentRoute("empty", emptyPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
