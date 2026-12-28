// The code block documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos (the highlighter and its grammars load here only).

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/code-block/demos"
import { codeBlockPreview } from "@/previews/code-block"

const route = componentRoute("code-block", codeBlockPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
