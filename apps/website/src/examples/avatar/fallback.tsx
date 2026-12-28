import { Avatar, AvatarFallback } from "@/components/ui/avatar"

export default function AvatarFallbackExample() {
  return (
    <div className="flex items-center gap-2">
      <Avatar aria-hidden>
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>
      <span className="text-sm">Jordan Diaz</span>
    </div>
  )
}
