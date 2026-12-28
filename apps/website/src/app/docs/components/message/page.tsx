// The message documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/message/demos"
import { messagePreview } from "@/previews/message"

const route = componentRoute("message", messagePreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
