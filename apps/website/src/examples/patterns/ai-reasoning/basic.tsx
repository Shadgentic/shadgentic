import { CircleCheckIcon } from "lucide-react"

import { TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

// Model output is untrusted: rendered as text, never as HTML.
const reasoning = `The deploy log has three phases. Install takes 38s and next build takes 2m 10s.
The build is slow because the image cache is keyed on the commit SHA, so every deploy starts cold.`

export default function ReasoningBasic() {
  return (
    <TraceCollapsible defaultOpen className="max-w-sm">
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <CircleCheckIcon />
          </TraceIcon>
          <TraceTitle>Thought</TraceTitle>
          <TraceDescription>12s</TraceDescription>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <p className="whitespace-pre-wrap">{reasoning}</p>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
