// The context-menu documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/context-menu/demos"
import { contextMenuPreview } from "@/previews/context-menu"

const route = componentRoute("context-menu", contextMenuPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
