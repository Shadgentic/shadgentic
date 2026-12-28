import { ChevronRightIcon } from "lucide-react"

import { Item, ItemActions, ItemContent, ItemTitle } from "@/components/ui/item"

export default function ItemLink() {
  return (
    <Item variant="outline" className="w-80" render={<a href="#settings" />}>
      <ItemContent>
        <ItemTitle>Account settings</ItemTitle>
      </ItemContent>
      <ItemActions>
        <ChevronRightIcon aria-hidden className="size-4" />
      </ItemActions>
    </Item>
  )
}
