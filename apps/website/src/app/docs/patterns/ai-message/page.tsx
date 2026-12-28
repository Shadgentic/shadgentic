// The message pattern documentation route (Step 6g-2): a static route whose client bundle holds
// only this pattern's example demos.

import { patternRoute } from "@/components/docs/pattern-route"
import { demos } from "@/examples/patterns/ai-message/demos"

const route = patternRoute("ai-message", demos)
export const generateMetadata = route.generateMetadata
export default route.Page
