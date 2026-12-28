// The aspect-ratio documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/aspect-ratio/demos"
import { aspectRatioPreview } from "@/previews/aspect-ratio"

const route = componentRoute("aspect-ratio", aspectRatioPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
