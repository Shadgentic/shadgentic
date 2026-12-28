import { ChevronsUpDownIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

export default function CollapsibleBasic() {
  return (
    <Collapsible className="flex w-72 flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium">Three repositories starred</span>
        <CollapsibleTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Show repositories" />}>
          <ChevronsUpDownIcon />
        </CollapsibleTrigger>
      </div>
      <div className="rounded-lg border px-3 py-2 text-sm">shadgentic</div>
      <CollapsibleContent className="flex flex-col gap-2">
        <div className="rounded-lg border px-3 py-2 text-sm">contracts</div>
        <div className="rounded-lg border px-3 py-2 text-sm">tokens</div>
      </CollapsibleContent>
    </Collapsible>
  )
}
