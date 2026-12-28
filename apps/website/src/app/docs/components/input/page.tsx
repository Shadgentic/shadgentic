// The input documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/input/demos"
import { inputPreview } from "@/previews/input"

const route = componentRoute("input", inputPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
