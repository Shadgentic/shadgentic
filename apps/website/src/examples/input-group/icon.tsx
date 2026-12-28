import { SearchIcon } from "lucide-react"

import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"

export default function InputGroupIcon() {
  return (
    <InputGroup className="w-72">
      <InputGroupInput aria-label="Search" placeholder="Search" />
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
    </InputGroup>
  )
}
