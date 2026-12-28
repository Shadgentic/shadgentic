import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"

export default function HoverCardSide() {
  return (
    <div className="flex flex-wrap gap-6 text-sm">
      {(["top", "right", "bottom", "left"] as const).map((side) => (
        <HoverCard key={side}>
          <HoverCardTrigger href="#" className="underline underline-offset-4">
            {side}
          </HoverCardTrigger>
          <HoverCardContent side={side} className="w-48">
            A preview on the {side}.
          </HoverCardContent>
        </HoverCard>
      ))}
    </div>
  )
}
