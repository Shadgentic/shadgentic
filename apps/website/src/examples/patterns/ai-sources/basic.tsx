import { ArrowUpRightIcon, GlobeIcon } from "lucide-react"

import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

const sources = [
  { title: "Install Astro | docs.astro.build", href: "https://docs.astro.build/en/install-and-setup/" },
  { title: "create-astro | npmjs.com", href: "https://www.npmjs.com/package/create-astro" },
  { title: "pnpm create | pnpm.io", href: "https://pnpm.io/cli/create" },
]

export default function SourcesBasic() {
  return (
    <TraceCollapsible defaultOpen className="max-w-sm">
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <GlobeIcon />
          </TraceIcon>
          <TraceTitle>Used {sources.length} sources</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <Trace>
          {sources.map((s) => (
            <a key={s.href} href={s.href} target="_blank" rel="noreferrer">
              <TraceLine>
                <TraceTitle>{s.title}</TraceTitle>
                <TraceIcon>
                  <ArrowUpRightIcon />
                </TraceIcon>
              </TraceLine>
            </a>
          ))}
        </Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
