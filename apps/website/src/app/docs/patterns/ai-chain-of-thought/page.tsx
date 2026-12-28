// The chain-of-thought pattern documentation route (Step 6g-1): a static route whose client bundle holds
// only this pattern's example demos.

import { patternRoute } from "@/components/docs/pattern-route"
import { demos } from "@/examples/patterns/ai-chain-of-thought/demos"

const route = patternRoute("ai-chain-of-thought", demos)
export const generateMetadata = route.generateMetadata
export default route.Page
