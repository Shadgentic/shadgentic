// Collapsible preview adapter: the installed Collapsible. The module adds no styling, so the
// preview composes a Button trigger and plain content; open and closed are live only.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

const collapsible = (props: { defaultOpen?: boolean; disabled?: boolean } = {}) => (
  <Collapsible {...props} className="flex w-64 flex-col gap-2">
    <CollapsibleTrigger render={<Button variant="outline" size="sm" />}>Order details</CollapsibleTrigger>
    <CollapsibleContent className="rounded-lg border px-3 py-2 text-sm">Shipped on 12 March, two items.</CollapsibleContent>
  </Collapsible>
)

export const collapsiblePreview: PreviewAdapter = {
  component: "collapsible",
  states: { render: { "state.disabled": () => collapsible({ disabled: true }) } },
  anatomy: { parts: ["part.root", "part.trigger", "part.content"], render: () => collapsible({ defaultOpen: true }) },
}
