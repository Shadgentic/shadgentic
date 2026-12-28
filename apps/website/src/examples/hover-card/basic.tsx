import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"

export default function HoverCardBasic() {
  // A preview of the linked page: the link works on its own, the card only adds a summary.
  return (
    <HoverCard>
      <HoverCardTrigger href="#" className="text-sm font-medium underline underline-offset-4">
        @shadgentic
      </HoverCardTrigger>
      <HoverCardContent>
        <div className="flex flex-col gap-1">
          <p className="font-medium">Shadgentic</p>
          <p className="text-muted-foreground">Contract-backed components and documentation.</p>
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}
