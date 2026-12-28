import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item"

export default function ItemBasic() {
  return (
    <Item className="w-80">
      <ItemContent>
        <ItemTitle>Two-factor authentication</ItemTitle>
        <ItemDescription>Adds a second step when you sign in.</ItemDescription>
      </ItemContent>
    </Item>
  )
}
