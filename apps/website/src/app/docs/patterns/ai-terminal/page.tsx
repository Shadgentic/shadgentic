// The terminal pattern documentation route (Step 6g-1): a static route whose client bundle holds
// only this pattern's example demos.

import { patternRoute } from "@/components/docs/pattern-route"
import { demos } from "@/examples/patterns/ai-terminal/demos"

const route = patternRoute("ai-terminal", demos)
export const generateMetadata = route.generateMetadata
export default route.Page
