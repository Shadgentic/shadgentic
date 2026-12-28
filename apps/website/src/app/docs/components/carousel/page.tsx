// The carousel documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/carousel/demos"
import { carouselPreview } from "@/previews/carousel"

const route = componentRoute("carousel", carouselPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
