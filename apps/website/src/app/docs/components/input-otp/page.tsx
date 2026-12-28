// The input-otp documentation route (OI-006): a static route whose client bundle holds only this
// component's preview adapter and example demos.

import { componentRoute } from "@/components/docs/component-route"
import { demos } from "@/examples/input-otp/demos"
import { inputOtpPreview } from "@/previews/input-otp"

const route = componentRoute("input-otp", inputOtpPreview, demos)
export const generateMetadata = route.generateMetadata
export default route.Page
