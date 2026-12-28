// The kbd documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/kbd/demos"
import { kbdPreview } from "@/previews/kbd"

const route = componentRoute("kbd", kbdPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
