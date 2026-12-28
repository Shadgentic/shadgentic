// The badge documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/badge/demos"
import { badgePreview } from "@/previews/badge"

const route = componentRoute("badge", badgePreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
