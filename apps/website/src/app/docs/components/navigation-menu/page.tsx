// The navigation-menu documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/navigation-menu/demos"
import { navigationMenuPreview } from "@/previews/navigation-menu"

const route = componentRoute("navigation-menu", navigationMenuPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
