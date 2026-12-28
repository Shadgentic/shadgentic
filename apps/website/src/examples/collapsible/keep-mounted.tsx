import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

export default function CollapsibleKeepMounted() {
  return (
    <Collapsible className="flex w-72 flex-col gap-2">
      <CollapsibleTrigger render={<Button variant="outline" size="sm" />}>Release notes</CollapsibleTrigger>
      <CollapsibleContent keepMounted className="rounded-lg border px-3 py-2 text-sm">
        Kept in the document while closed (hidden), so its form state survives.
      </CollapsibleContent>
    </Collapsible>
  )
}
