// The attachment documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/attachment/demos"
import { attachmentPreview } from "@/previews/attachment"

const route = componentRoute("attachment", attachmentPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
