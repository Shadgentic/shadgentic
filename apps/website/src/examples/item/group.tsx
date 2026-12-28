import { Item, ItemContent, ItemGroup, ItemSeparator, ItemTitle } from "@/components/ui/item"

export default function ItemGroupExample() {
  return (
    <ItemGroup className="w-80">
      <Item role="listitem">
        <ItemContent>
          <ItemTitle>Inbox</ItemTitle>
        </ItemContent>
      </Item>
      <ItemSeparator />
      <Item role="listitem">
        <ItemContent>
          <ItemTitle>Archive</ItemTitle>
        </ItemContent>
      </Item>
    </ItemGroup>
  )
}
