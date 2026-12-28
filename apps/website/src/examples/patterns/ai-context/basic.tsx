import { Button } from "@/components/ui/button"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { Progress } from "@/components/ui/progress"

// Local fixtures: the usage figures are the consumer's data.
const used = 8
const usage = [
  { label: "Input", value: "8.4k" },
  { label: "Output", value: "1.2k" },
  { label: "Reasoning", value: "0.6k" },
]

export default function ContextBasic() {
  return (
    <HoverCard>
      <HoverCardTrigger render={<Button variant="outline" size="sm" />}>{used}% context</HoverCardTrigger>
      <HoverCardContent className="flex w-60 flex-col gap-3">
        <Progress value={used} aria-label="Context used" />
        <div className="flex flex-col gap-1">
          {usage.map((u) => (
            <div key={u.label} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">{u.label}</span>
              <span>{u.value}</span>
            </div>
          ))}
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}
