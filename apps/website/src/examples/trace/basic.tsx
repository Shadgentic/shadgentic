import { FileSearchIcon, TerminalIcon } from "lucide-react"

import { Trace, TraceDescription, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

export default function TraceBasic() {
  return (
    <Trace className="max-w-sm">
      <TraceLine>
        <TraceIcon>
          <FileSearchIcon />
        </TraceIcon>
        <TraceTitle>Read package.json</TraceTitle>
      </TraceLine>
      <TraceLine>
        <TraceIcon>
          <TerminalIcon />
        </TraceIcon>
        <TraceTitle>Ran pnpm install</TraceTitle>
        <TraceDescription>14s</TraceDescription>
      </TraceLine>
    </Trace>
  )
}
