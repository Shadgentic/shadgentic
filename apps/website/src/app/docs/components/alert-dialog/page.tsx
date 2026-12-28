// The alert-dialog documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/alert-dialog/demos"
import { alertDialogPreview } from "@/previews/alert-dialog"

const route = componentRoute("alert-dialog", alertDialogPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
