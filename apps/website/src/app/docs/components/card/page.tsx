// The card documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/card/demos"
import { cardPreview } from "@/previews/card"

const route = componentRoute("card", cardPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
