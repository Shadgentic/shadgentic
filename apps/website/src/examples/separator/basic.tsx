import { Separator } from "@/components/ui/separator"

export default function SeparatorBasic() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-3 text-sm">
      <p className="font-medium">Account</p>
      <Separator />
      <p className="text-muted-foreground">Profile, security and notifications.</p>
    </div>
  )
}
