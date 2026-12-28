import { Avatar, AvatarBadge, AvatarFallback } from "@/components/ui/avatar"

export default function AvatarWithBadge() {
  return (
    <div className="flex items-center gap-2">
      <Avatar size="lg">
        <AvatarFallback>SK</AvatarFallback>
        <AvatarBadge />
      </Avatar>
      <span className="text-sm">Sam Kim (online)</span>
    </div>
  )
}
