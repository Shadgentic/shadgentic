// The bubble documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/bubble/demos"
import { bubblePreview } from "@/previews/bubble"

const route = componentRoute("bubble", bubblePreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
