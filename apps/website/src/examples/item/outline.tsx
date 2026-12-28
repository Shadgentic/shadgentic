import { Button } from "@/components/ui/button"
import { Item, ItemActions, ItemContent, ItemTitle } from "@/components/ui/item"

export default function ItemOutline() {
  return (
    <Item variant="outline" className="w-80">
      <ItemContent>
        <ItemTitle>Email notifications</ItemTitle>
      </ItemContent>
      <ItemActions>
        <Button variant="outline" size="sm">
          Manage
        </Button>
      </ItemActions>
    </Item>
  )
}
