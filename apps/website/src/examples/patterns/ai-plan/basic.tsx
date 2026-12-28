import { CircleCheckIcon, CircleDotIcon, CircleIcon, RouteIcon } from "lucide-react"

import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

const steps = [
  { title: "Add the image domains to next.config.ts", status: "done" },
  { title: "Replace img tags with next/image", status: "done" },
  { title: "Set sizes on the hero image", status: "running" },
  { title: "Check the Lighthouse score", status: "pending" },
] as const

export default function PlanBasic() {
  const done = steps.filter((s) => s.status === "done").length
  return (
    <TraceCollapsible defaultOpen className="max-w-sm">
      <TraceCollapsibleTrigger>
        <TraceLine status="running">
          <TraceIcon>
            <RouteIcon />
          </TraceIcon>
          <TraceTitle>Optimize the landing page images</TraceTitle>
          <TraceDescription>
            {done} of {steps.length}
          </TraceDescription>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <Trace>
          {steps.map((s) => (
            <TraceLine key={s.title} status={s.status === "done" ? undefined : s.status}>
              <TraceIcon>{s.status === "done" ? <CircleCheckIcon /> : s.status === "running" ? <CircleDotIcon /> : <CircleIcon />}</TraceIcon>
              <TraceTitle>{s.title}</TraceTitle>
            </TraceLine>
          ))}
        </Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
