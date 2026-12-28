// The combobox documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/combobox/demos"
import { comboboxPreview } from "@/previews/combobox"

const route = componentRoute("combobox", comboboxPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
