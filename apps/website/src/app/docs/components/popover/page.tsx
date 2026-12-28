// The popover documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/popover/demos"
import { popoverPreview } from "@/previews/popover"

const route = componentRoute("popover", popoverPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
