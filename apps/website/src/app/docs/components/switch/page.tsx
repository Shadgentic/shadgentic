// The switch documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/switch/demos"
import { switchPreview } from "@/previews/switch"

const route = componentRoute("switch", switchPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
