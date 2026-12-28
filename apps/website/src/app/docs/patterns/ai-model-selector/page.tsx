// The model selector pattern documentation route (Step 6g-2): a static route whose client bundle holds
// only this pattern's example demos.

import { patternRoute } from "@/components/docs/pattern-route"
import { demos } from "@/examples/patterns/ai-model-selector/demos"

const route = patternRoute("ai-model-selector", demos)
export const generateMetadata = route.generateMetadata
export default route.Page
