import { CircleXIcon, FileCodeIcon, LayersIcon } from "lucide-react"

import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

// The error and its frames are untrusted text: rendered as text; file paths are not links.
const error = "TypeError: Cannot read properties of undefined (reading 'total')"
const appFrames = ["formatInvoice in app/lib/billing.ts:42", "InvoiceRow in app/components/invoice-row.tsx:18"]
const frameworkFrames = [
  "at renderWithHooks (node_modules/react-dom/cjs/react-dom.development.js:15486:18)",
  "at beginWork (node_modules/react-dom/cjs/react-dom.development.js:19049:16)",
  "at performUnitOfWork (node_modules/react-dom/cjs/react-dom.development.js:26557:12)",
  "at workLoopSync (node_modules/react-dom/cjs/react-dom.development.js:26466:5)",
]

export default function StackTraceBasic() {
  return (
    <TraceCollapsible defaultOpen className="max-w-md">
      <TraceCollapsibleTrigger>
        <TraceLine status="error">
          <TraceIcon>
            <CircleXIcon />
          </TraceIcon>
          <TraceTitle className="truncate">Failed: {error}</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="flex flex-col gap-2">
        <p className="font-mono text-xs text-destructive">{error}</p>
        <Trace>
          {appFrames.map((f) => (
            <TraceLine key={f}>
              <TraceIcon>
                <FileCodeIcon />
              </TraceIcon>
              <TraceTitle>{f}</TraceTitle>
            </TraceLine>
          ))}
          <TraceCollapsible defaultOpen>
            <TraceCollapsibleTrigger>
              <TraceLine>
                <TraceIcon>
                  <LayersIcon />
                </TraceIcon>
                <TraceTitle>{frameworkFrames.length} framework frames</TraceTitle>
              </TraceLine>
            </TraceCollapsibleTrigger>
            <TraceCollapsibleContent>
              <ol className="flex flex-col gap-1 overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs text-muted-foreground">
                {frameworkFrames.map((f) => (
                  <li key={f} className="whitespace-nowrap">
                    {f}
                  </li>
                ))}
              </ol>
            </TraceCollapsibleContent>
          </TraceCollapsible>
        </Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
