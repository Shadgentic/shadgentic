// The date picker pattern documentation route (Step 6h-1): a static route whose client bundle holds
// only this pattern's example demos.

import { patternRoute } from "@/components/docs/pattern-route"
import { demos } from "@/examples/patterns/date-picker/demos"

const route = patternRoute("date-picker", demos)
export const generateMetadata = route.generateMetadata
export default route.Page
