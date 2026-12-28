import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"

export default function AccordionDisabled() {
  return (
    <Accordion className="w-96">
      <AccordionItem value="plan">
        <AccordionTrigger>Current plan</AccordionTrigger>
        <AccordionContent>Pro, billed yearly.</AccordionContent>
      </AccordionItem>
      <AccordionItem value="seats" disabled>
        <AccordionTrigger>Seats (managed by your organization)</AccordionTrigger>
        <AccordionContent>Ten seats.</AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
