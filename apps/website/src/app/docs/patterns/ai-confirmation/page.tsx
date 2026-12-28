// The confirmation pattern documentation route (Step 6g-3): a static route whose client bundle holds
// only this pattern's example demos.

import { patternRoute } from "@/components/docs/pattern-route"
import { demos } from "@/examples/patterns/ai-confirmation/demos"

const route = patternRoute("ai-confirmation", demos)
export const generateMetadata = route.generateMetadata
export default route.Page
