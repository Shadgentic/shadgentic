import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"

export default function CommandDisabledItem() {
  return (
    <Command label="Workspace actions" className="max-w-sm border">
      <CommandInput placeholder="Search actions…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandItem>Invite member</CommandItem>
        <CommandItem disabled>Delete workspace (owners only)</CommandItem>
      </CommandList>
    </Command>
  )
}
