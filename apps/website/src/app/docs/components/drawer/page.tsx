// The drawer documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/drawer/demos"
import { drawerPreview } from "@/previews/drawer"

const route = componentRoute("drawer", drawerPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
