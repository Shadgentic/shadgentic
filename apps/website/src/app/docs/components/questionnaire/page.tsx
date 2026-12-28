// The questionnaire documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos (the @shadcn/react primitive loads here only).

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/questionnaire/demos"
import { questionnairePreview } from "@/previews/questionnaire"

const route = componentRoute("questionnaire", questionnairePreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
