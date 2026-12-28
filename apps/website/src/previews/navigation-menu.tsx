// Navigation Menu preview adapter: the installed Navigation Menu with one trigger and its links.
// Opening, focus movement and positioning are Base UI runtime, and the links are consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import NavigationMenuLinks from "@/examples/navigation-menu/links"

export const navigationMenuPreview: PreviewAdapter = {
  component: "navigation-menu",
  anatomy: { parts: ["part.root", "part.list", "part.item", "part.trigger", "part.trigger-icon", "part.positioner", "part.popup", "part.viewport", "part.content", "part.link"], render: () => <NavigationMenuLinks /> },
}
