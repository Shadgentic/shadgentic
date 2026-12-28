// The command documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/command/demos"
import { commandPreview } from "@/previews/command"

const route = componentRoute("command", commandPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
