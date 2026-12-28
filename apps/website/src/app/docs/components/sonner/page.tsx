// The sonner documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/sonner/demos"
import { sonnerPreview } from "@/previews/sonner"

const route = componentRoute("sonner", sonnerPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
