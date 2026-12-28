// The message scroller documentation route (OI-006): a static route whose client bundle holds only
// this component's preview adapter and example demos (the @shadcn/react primitive loads here and on
// the questionnaire route only).

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/message-scroller/demos"
import { messageScrollerPreview } from "@/previews/message-scroller"

const route = componentRoute("message-scroller", messageScrollerPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
