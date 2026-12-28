// The toast documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/toast/demos"
import { toastPreview } from "@/previews/toast"

const route = componentRoute("toast", toastPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
