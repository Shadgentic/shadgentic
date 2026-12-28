// The context pattern documentation route (Step 6g-3b): a static route whose client bundle holds
// only this pattern's example demos.

import { patternRoute } from "@/components/docs/pattern-route"
import { demos } from "@/examples/patterns/ai-context/demos"

const route = patternRoute("ai-context", demos)
export const generateMetadata = route.generateMetadata
export default route.Page
