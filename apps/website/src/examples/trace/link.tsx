import { FileTextIcon } from "lucide-react"

import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

export default function TraceLinkExample() {
  return (
    <Trace className="max-w-sm">
      <a href="#sources">
        <TraceLine>
          <TraceIcon>
            <FileTextIcon />
          </TraceIcon>
          <TraceTitle>Read implementation notes</TraceTitle>
        </TraceLine>
      </a>
    </Trace>
  )
}
