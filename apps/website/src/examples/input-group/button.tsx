import { CopyIcon } from "lucide-react"

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"

export default function InputGroupButtonExample() {
  return (
    <InputGroup className="w-72">
      <InputGroupInput aria-label="Share link" readOnly defaultValue="https://example.com/s/a1b2" />
      <InputGroupAddon align="inline-end">
        <InputGroupButton size="icon-xs" aria-label="Copy link">
          <CopyIcon />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
