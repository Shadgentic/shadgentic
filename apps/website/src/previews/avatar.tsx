// Avatar preview adapter: the installed Avatar for each size the contract lists (fallback only,
// so the preview does not depend on an image loading), and a composition with a badge.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

export const avatarPreview: PreviewAdapter = {
  component: "avatar",
  matrix: {
    rows: "prop.size",
    render: (v) => (
      <Avatar size={v["prop.size"] as never}>
        <AvatarFallback>AB</AvatarFallback>
      </Avatar>
    ),
  },
  anatomy: {
    parts: ["part.image", "part.fallback", "part.badge"],
    render: () => (
      <Avatar size="lg">
        <AvatarImage src="/globe.svg" alt="Globe" />
        <AvatarFallback>GL</AvatarFallback>
        <AvatarBadge />
      </Avatar>
    ),
  },
}
