import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

export default function DialogWithoutCloseButton() {
  // Without the corner button, provide another way to close (Escape also closes it).
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>Open</DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Session expiring</DialogTitle>
          <DialogDescription>Your session ends in two minutes.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button />}>Stay signed in</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
