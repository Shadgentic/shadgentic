// The sheet documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/sheet/demos"
import { sheetPreview } from "@/previews/sheet"

const route = componentRoute("sheet", sheetPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
