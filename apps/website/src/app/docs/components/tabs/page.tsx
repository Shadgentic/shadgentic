// The tabs documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/tabs/demos"
import { tabsPreview } from "@/previews/tabs"

const route = componentRoute("tabs", tabsPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
