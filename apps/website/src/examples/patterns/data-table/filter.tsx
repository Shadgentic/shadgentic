"use client"

import { Circle, CircleCheck, CircleHelp, CircleOff, Timer } from "lucide-react"

import { Checkbox } from "@/components/ui/checkbox"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command"

// A faceted filter's popover content on its own: a closed popover renders no content in server markup.
// Local fixtures: the options, their counts and the selection are the consumer's.
const options = [
  { value: "backlog", label: "Backlog", icon: CircleHelp, count: 3 },
  { value: "todo", label: "Todo", icon: Circle, count: 2 },
  { value: "in progress", label: "In Progress", icon: Timer, count: 3 },
  { value: "done", label: "Done", icon: CircleCheck, count: 3 },
  { value: "canceled", label: "Canceled", icon: CircleOff, count: 1 },
]
const selected = new Set(["todo", "in progress"])

export default function DataTableFilter() {
  return (
    <Command className="w-50 rounded-lg border">
      <CommandInput placeholder="Status" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup>
          {options.map((o) => (
            <CommandItem key={o.value}>
              <Checkbox checked={selected.has(o.value)} tabIndex={-1} aria-hidden />
              <o.icon className="size-4 text-muted-foreground" />
              <span>{o.label}</span>
              <span className="ms-auto font-mono text-xs text-muted-foreground">{o.count}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup>
          <CommandItem className="justify-center text-center">Clear filters</CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  )
}
