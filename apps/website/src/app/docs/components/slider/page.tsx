// The slider documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/slider/demos"
import { sliderPreview } from "@/previews/slider"

const route = componentRoute("slider", sliderPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
