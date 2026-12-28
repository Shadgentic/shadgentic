"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"

export default function CommandDialogExample() {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      {/* Opening the palette from a keyboard shortcut is the application's responsibility. */}
      <Button variant="outline" onClick={() => setOpen(true)}>
        Open command palette
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Command palette" description="Search for a command to run">
        {/* CommandDialog renders the dialog only: the palette inside it is a Command, as in upstream's example. */}
        <Command>
          <CommandInput placeholder="Type a command or search…" />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Navigation">
              <CommandItem onSelect={() => setOpen(false)}>Dashboard</CommandItem>
              <CommandItem onSelect={() => setOpen(false)}>Projects</CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}
