import { TerminalIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"

// The pattern only asks: approving or denying is the consumer's action, and nothing runs from here.
export default function ConfirmationBasic() {
  return (
    <Item variant="outline" size="sm" className="w-full max-w-md">
      <ItemMedia variant="icon">
        <TerminalIcon />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Run rm -rf dist?</ItemTitle>
        <ItemDescription>The command runs in this project.</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button variant="outline" size="sm">
          Deny
        </Button>
        <Button size="sm">Approve</Button>
      </ItemActions>
    </Item>
  )
}
