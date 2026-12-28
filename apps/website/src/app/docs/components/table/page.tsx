// The table documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/table/demos"
import { tablePreview } from "@/previews/table"

const route = componentRoute("table", tablePreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
