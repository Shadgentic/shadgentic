// The separator documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/separator/demos"
import { separatorPreview } from "@/previews/separator"

const route = componentRoute("separator", separatorPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
