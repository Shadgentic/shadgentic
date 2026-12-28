// The textarea documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/textarea/demos"
import { textareaPreview } from "@/previews/textarea"

const route = componentRoute("textarea", textareaPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
