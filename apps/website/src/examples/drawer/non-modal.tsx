import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"

export default function DrawerNonModal() {
  // modal={false}: no backdrop, and the page stays interactive.
  return (
    <Drawer modal={false}>
      <DrawerTrigger render={<Button variant="outline" />}>Non-modal</DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Mini player</DrawerTitle>
          <DrawerDescription>Keep browsing while this stays open.</DrawerDescription>
        </DrawerHeader>
      </DrawerContent>
    </Drawer>
  )
}
