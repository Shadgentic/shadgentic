import { CircleCheckIcon } from "lucide-react"

import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

const calls = ["Read the build log", "Searched the code for cacheKey", "Read lib/cache.ts"]
// Model output is untrusted: rendered as text, never as HTML.
const result = "The cache is keyed on the commit SHA."

export default function SubagentBasic() {
  return (
    <TraceCollapsible defaultOpen className="max-w-sm">
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <CircleCheckIcon />
          </TraceIcon>
          <TraceTitle>Ran the research agent</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="flex flex-col gap-3">
        <Trace>
          {calls.map((call) => (
            <TraceLine key={call}>
              <TraceIcon>
                <CircleCheckIcon />
              </TraceIcon>
              <TraceTitle>{call}</TraceTitle>
            </TraceLine>
          ))}
        </Trace>
        <p>{result}</p>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
