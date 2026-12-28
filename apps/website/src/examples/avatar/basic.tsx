import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

export default function AvatarBasic() {
  return (
    <Avatar>
      <AvatarImage src="/globe.svg" alt="Globe team" />
      <AvatarFallback>GT</AvatarFallback>
    </Avatar>
  )
}
