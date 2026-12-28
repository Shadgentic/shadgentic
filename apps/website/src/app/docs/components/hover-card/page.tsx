// The hover-card documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/hover-card/demos"
import { hoverCardPreview } from "@/previews/hover-card"

const route = componentRoute("hover-card", hoverCardPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
