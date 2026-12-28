// The pagination documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/pagination/demos"
import { paginationPreview } from "@/previews/pagination"

const route = componentRoute("pagination", paginationPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
