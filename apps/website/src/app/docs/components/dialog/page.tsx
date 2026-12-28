// The dialog documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/dialog/demos"
import { dialogPreview } from "@/previews/dialog"

const route = componentRoute("dialog", dialogPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
