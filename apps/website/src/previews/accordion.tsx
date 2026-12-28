// Accordion preview adapter: the installed Accordion with three items. Item values and content are
// consumer data; expansion is live only.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"

const accordion = (props: { disabled?: boolean } = {}) => (
  <Accordion defaultValue={["shipping"]} className="w-80" disabled={props.disabled}>
    <AccordionItem value="shipping">
      <AccordionTrigger>Shipping</AccordionTrigger>
      <AccordionContent>Orders ship within two business days.</AccordionContent>
    </AccordionItem>
    <AccordionItem value="returns">
      <AccordionTrigger>Returns</AccordionTrigger>
      <AccordionContent>Return unused items within 30 days.</AccordionContent>
    </AccordionItem>
    <AccordionItem value="warranty">
      <AccordionTrigger>Warranty</AccordionTrigger>
      <AccordionContent>Two years on every product.</AccordionContent>
    </AccordionItem>
  </Accordion>
)

export const accordionPreview: PreviewAdapter = {
  component: "accordion",
  states: { render: { "state.disabled": () => accordion({ disabled: true }) } },
  anatomy: { parts: ["part.root", "part.item", "part.trigger", "part.indicator", "part.content"], render: () => accordion() },
}
