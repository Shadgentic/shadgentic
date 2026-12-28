import { TerminalIcon } from "lucide-react"

import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block"
import { TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

// Command output is untrusted: rendered as text; escape sequences are not interpreted.
const output = `> acme-chat@0.1.0 build
> next build

   ▲ Next.js 16.3.0
 ✓ Compiled successfully in 4.2s
 ✓ Generating static pages (12/12)`

export default function TerminalBasic() {
  return (
    <TraceCollapsible defaultOpen className="max-w-sm">
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <TerminalIcon />
          </TraceIcon>
          <TraceTitle>Ran pnpm build</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <CodeBlock size="sm">
          <CodeBlockContent wrap className="max-h-64">
            {output}
          </CodeBlockContent>
        </CodeBlock>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
