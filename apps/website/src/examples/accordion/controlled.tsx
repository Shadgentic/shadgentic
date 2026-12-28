"use client"

import { useState } from "react"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"

export default function AccordionControlled() {
  const [value, setValue] = useState<string[]>(["profile"])
  return (
    <div className="flex w-96 flex-col gap-2">
      <Accordion value={value} onValueChange={(v) => setValue(v as string[])}>
        <AccordionItem value="profile">
          <AccordionTrigger>Profile</AccordionTrigger>
          <AccordionContent>Name and avatar.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="security">
          <AccordionTrigger>Security</AccordionTrigger>
          <AccordionContent>Password and two-factor authentication.</AccordionContent>
        </AccordionItem>
      </Accordion>
      <p className="text-sm text-muted-foreground">Open: {value.join(", ") || "none"}</p>
    </div>
  )
}
