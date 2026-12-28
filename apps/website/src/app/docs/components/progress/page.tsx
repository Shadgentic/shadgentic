// The progress documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/progress/demos"
import { progressPreview } from "@/previews/progress"

const route = componentRoute("progress", progressPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
