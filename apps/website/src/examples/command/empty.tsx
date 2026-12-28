import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"

export default function CommandEmptyResults() {
  return (
    // The search matches no item, so cmdk renders the empty message.
    <Command label="Files" className="max-w-sm border" defaultValue="">
      <CommandInput placeholder="Search files…" defaultValue="quarterly report" />
      <CommandList>
        <CommandEmpty>No files match your search.</CommandEmpty>
        <CommandItem>README.md</CommandItem>
        <CommandItem>package.json</CommandItem>
      </CommandList>
    </Command>
  )
}
