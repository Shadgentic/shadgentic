"use client"

import { CalculatorIcon, CalendarIcon, SmileIcon } from "lucide-react"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"

export default function CommandBasic() {
  return (
    <Command label="Quick actions" className="max-w-sm border">
      <CommandInput placeholder="Type a command or search…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandItem onSelect={() => {}}>
          <CalendarIcon />
          Calendar
        </CommandItem>
        <CommandItem onSelect={() => {}}>
          <SmileIcon />
          Search emoji
        </CommandItem>
        <CommandItem onSelect={() => {}}>
          <CalculatorIcon />
          Calculator
        </CommandItem>
      </CommandList>
    </Command>
  )
}
