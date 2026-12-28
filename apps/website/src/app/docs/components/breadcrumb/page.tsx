// The breadcrumb documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/breadcrumb/demos"
import { breadcrumbPreview } from "@/previews/breadcrumb"

const route = componentRoute("breadcrumb", breadcrumbPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
