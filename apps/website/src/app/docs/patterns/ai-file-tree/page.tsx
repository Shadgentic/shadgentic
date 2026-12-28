// The file tree pattern documentation route (Step 6g-3b): a static route whose client bundle holds
// only this pattern's example demos.

import { patternRoute } from "@/components/docs/pattern-route"
import { demos } from "@/examples/patterns/ai-file-tree/demos"

const route = patternRoute("ai-file-tree", demos)
export const generateMetadata = route.generateMetadata
export default route.Page
