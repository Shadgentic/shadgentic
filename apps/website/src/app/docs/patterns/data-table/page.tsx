// The data table pattern documentation route (Step 6h-2): a static route whose client bundle holds
// only this pattern's example demos, and so the only one that loads TanStack Table.

import { patternRoute } from "@/components/docs/pattern-route"
import { demos } from "@/examples/patterns/data-table/demos"

const route = patternRoute("data-table", demos)
export const generateMetadata = route.generateMetadata
export default route.Page
