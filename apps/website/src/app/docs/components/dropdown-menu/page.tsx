// The dropdown-menu documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/dropdown-menu/demos"
import { dropdownMenuPreview } from "@/previews/dropdown-menu"

const route = componentRoute("dropdown-menu", dropdownMenuPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
