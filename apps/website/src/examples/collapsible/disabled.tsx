import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

export default function CollapsibleDisabled() {
  return (
    <Collapsible disabled className="flex w-72 flex-col gap-2">
      <CollapsibleTrigger render={<Button variant="outline" size="sm" />}>Advanced settings</CollapsibleTrigger>
      <CollapsibleContent className="rounded-lg border px-3 py-2 text-sm">Available on the Pro plan.</CollapsibleContent>
    </Collapsible>
  )
}
