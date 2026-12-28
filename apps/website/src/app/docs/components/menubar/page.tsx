// The menubar documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/menubar/demos"
import { menubarPreview } from "@/previews/menubar"

const route = componentRoute("menubar", menubarPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
