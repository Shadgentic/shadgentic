// The native-select documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/native-select/demos"
import { nativeSelectPreview } from "@/previews/native-select"

const route = componentRoute("native-select", nativeSelectPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
