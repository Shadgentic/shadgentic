// The alert documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/alert/demos"
import { alertPreview } from "@/previews/alert"

const route = componentRoute("alert", alertPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
