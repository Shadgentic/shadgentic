// Trace preview adapter: the installed TraceLine for each status the contract lists, and a
// composition with a line and an open collapsible step. Statuses are information the application
// supplies; expansion is the Collapsible's.

import { TerminalIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

export const tracePreview: PreviewAdapter = {
  component: "trace",
  matrix: {
    rows: "prop.status",
    render: (v) => (
      <Trace className="w-64">
        <TraceLine status={v["prop.status"] === "default" ? undefined : (v["prop.status"] as never)}>
          <TraceIcon>
            <TerminalIcon />
          </TraceIcon>
          <TraceTitle>Ran pnpm install</TraceTitle>
        </TraceLine>
      </Trace>
    ),
  },
  anatomy: {
    parts: ["part.root", "part.line", "part.icon", "part.title", "part.description", "part.collapsible", "part.trigger", "part.chevron", "part.content"],
    render: () => (
      <Trace className="w-72">
        <TraceLine>
          <TraceIcon>
            <TerminalIcon />
          </TraceIcon>
          <TraceTitle>Ran pnpm install</TraceTitle>
          <TraceDescription>14s</TraceDescription>
        </TraceLine>
        <TraceCollapsible defaultOpen>
          <TraceCollapsibleTrigger>
            <TraceLine>
              <TraceTitle>Ran node --version</TraceTitle>
            </TraceLine>
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>v24.18.0</TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
    ),
  },
}
