import { Badge } from "@/components/ui/badge"

export default function BadgeRenderAsLink() {
  return <Badge render={<a href="#examples" />}>Changelog</Badge>
}
