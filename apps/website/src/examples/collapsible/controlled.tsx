"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

export default function CollapsibleControlled() {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex w-72 flex-col gap-2">
      <CollapsibleTrigger render={<Button variant="outline" size="sm" />}>{open ? "Hide" : "Show"} filters</CollapsibleTrigger>
      <CollapsibleContent className="rounded-lg border px-3 py-2 text-sm">Status, owner and date range.</CollapsibleContent>
    </Collapsible>
  )
}
