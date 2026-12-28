import Image from "next/image"

import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"

export default function ItemWithImage() {
  return (
    <Item variant="muted" className="w-80">
      <ItemMedia variant="image">
        <Image src="/globe.svg" alt="" width={40} height={40} />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>World tour</ItemTitle>
        <ItemDescription>Twelve cities, one playlist.</ItemDescription>
      </ItemContent>
    </Item>
  )
}
