// The trace documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/trace/demos"
import { tracePreview } from "@/previews/trace"

const route = componentRoute("trace", tracePreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
