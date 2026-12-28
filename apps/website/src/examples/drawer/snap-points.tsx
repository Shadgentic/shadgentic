import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"

export default function DrawerSnapPoints() {
  // Snap points are fractions of the viewport height (or pixel values); swiping moves between them.
  return (
    <Drawer snapPoints={[0.4, 1]} showSwipeHandle>
      <DrawerTrigger render={<Button variant="outline" />}>Snap points</DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Directions</DrawerTitle>
          <DrawerDescription>Swipe up to see the full route.</DrawerDescription>
        </DrawerHeader>
      </DrawerContent>
    </Drawer>
  )
}
