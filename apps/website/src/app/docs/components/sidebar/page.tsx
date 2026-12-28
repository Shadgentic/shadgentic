// The sidebar documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos (sidebar.tsx and its use-mobile hook load only here).

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/sidebar/demos"
import { sidebarPreview } from "@/previews/sidebar"

const route = componentRoute("sidebar", sidebarPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
